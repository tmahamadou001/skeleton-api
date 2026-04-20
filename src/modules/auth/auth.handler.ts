import type { Request, Response } from 'express'
import type { User, Session, AuthError } from '@supabase/supabase-js'
import type { AuthenticatedRequest } from './auth.types'
import type {
  RegisterInput,
  LoginInput,
  RefreshInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  UpdateMeInput,
} from './auth.schema'
import { success, created, error, ApiErrors } from '../../utils/response'
import { supabase, supabaseAdmin } from '../../config/supabase'
import { logger } from '../../middlewares/logger'
import { logSuccess, logFailure } from '../../utils/audit'

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Safe user shape returned to clients — never expose raw Supabase internals
function formatUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    email_confirmed: !!user.email_confirmed_at,
    user_metadata: user.user_metadata ?? {},
    created_at: user.created_at,
  }
}

// Only expose the fields the client actually needs from a session
function formatSession(session: Session) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: session.expires_in,
    token_type: session.token_type,
  }
}

// Map Supabase AuthError to appropriate HTTP responses
// Keeps Supabase error internals off the wire
function mapAuthError(err: AuthError, res: Response): void {
  const msg = err.message.toLowerCase()

  if (err.status === 429 || msg.includes('rate limit')) {
    error(res, 'Too many requests — please try again later.', 429)
    return
  }
  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials') ||
    msg.includes('email not confirmed')
  ) {
    // Intentionally vague: do not reveal whether the email exists
    error(res, 'Invalid email or password.', 401)
    return
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    error(res, 'An account with this email already exists.', 409)
    return
  }
  if (msg.includes('weak_password') || (msg.includes('password') && msg.includes('weak'))) {
    error(res, 'Password is too weak — choose a stronger one.', 422)
    return
  }
  if (
    msg.includes('token is expired') ||
    msg.includes('invalid refresh token') ||
    msg.includes('refresh_token_not_found')
  ) {
    error(res, 'Session expired — please sign in again.', 401)
    return
  }

  logger.error({ err }, 'Supabase auth error')
  ApiErrors.internal(res)
}

// ─── Handlers ────────────────────────────────────────────────────────────────

/**
 * POST /auth/register
 * Creates a new user account.
 * If email confirmation is enabled in Supabase, session will be null
 * and the user must confirm their email before they can sign in.
 */
export async function register(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as RegisterInput

  const { data, error: authErr } = await supabase.auth.signUp({ email, password })

  if (authErr) {
    void logFailure('auth.register', req, authErr.message, { metadata: { email } })
    mapAuthError(authErr, res)
    return
  }

  if (!data.user) {
    ApiErrors.internal(res)
    return
  }

  void logSuccess('auth.register', req, {
    userId: data.user.id,
    metadata: { email: data.user.email, email_confirmed: !!data.session },
  })

  // session is null when email confirmation is required
  if (!data.session) {
    success(
      res,
      {
        user: formatUser(data.user),
        session: null,
        message: 'Account created. Please check your email to confirm your account.',
      },
      201
    )
    return
  }

  created(res, {
    user: formatUser(data.user),
    session: formatSession(data.session),
  })
}

/**
 * POST /auth/login
 * Signs in with email + password.
 * Returns access_token + refresh_token on success.
 *
 * Token note: Supabase issues a signed JWT (RS256 or HS256 depending on project settings).
 * The access_token is short-lived (~1 hour). Use refresh_token to get a new one.
 */
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as LoginInput

  const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password })

  if (authErr || !data.session) {
    void logFailure('auth.login', req, authErr?.message || 'Sign-in failed', {
      metadata: { email },
    })
    if (authErr) mapAuthError(authErr, res)
    else error(res, 'Sign-in failed.', 401)
    return
  }

  void logSuccess('auth.login', req, {
    userId: data.user.id,
    metadata: { email: data.user.email },
  })

  success(res, {
    user: formatUser(data.user),
    session: formatSession(data.session),
  })
}

/**
 * POST /auth/logout
 * Revokes the current session server-side via the Supabase Admin API.
 * The client should also discard the stored tokens.
 * Requires: Authorization: Bearer <access_token>
 */
export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { error: authErr } = await supabaseAdmin.auth.admin.signOut(req.token)

  if (authErr) {
    // Non-fatal: token may already be expired — still return success
    logger.warn({ err: authErr }, 'signOut warning (token may already be invalid)')
  }

  void logSuccess('auth.logout', req, { userId: req.user.id })

  success(res, { message: 'Signed out successfully.' })
}

/**
 * POST /auth/refresh
 * Exchanges a refresh_token for a new access_token + refresh_token pair.
 * The old refresh_token is invalidated after use (rotation).
 */
export async function refreshToken(req: Request, res: Response): Promise<void> {
  const { refresh_token } = req.body as RefreshInput

  const { data, error: authErr } = await supabase.auth.refreshSession({ refresh_token })

  if (authErr || !data.session) {
    if (authErr) mapAuthError(authErr, res)
    else error(res, 'Unable to refresh session.', 401)
    return
  }

  success(res, { session: formatSession(data.session) })
}

/**
 * POST /auth/forgot-password
 * Sends a password reset email via Supabase.
 * The email contains a link that redirects to `redirect_to` with a recovery access_token.
 * The frontend should extract the token and call POST /auth/reset-password.
 *
 * Always returns 200 regardless of whether the email exists (security: no email enumeration).
 */
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { email, redirect_to } = req.body as ForgotPasswordInput

  const options = redirect_to ? { redirectTo: redirect_to } : undefined

  const { error: authErr } = await supabase.auth.resetPasswordForEmail(email, options)

  if (authErr) {
    // Only log + fail on rate-limit or server errors — not on unknown email
    if (authErr.status === 429) {
      error(res, 'Too many requests — please try again later.', 429)
      return
    }
    logger.error({ err: authErr }, 'resetPasswordForEmail error')
    ApiErrors.internal(res)
    return
  }

  // Always the same message — prevents email enumeration
  success(res, {
    message: 'If an account exists for that email, a reset link has been sent.',
  })
}

/**
 * POST /auth/reset-password
 * Updates the authenticated user's password.
 * The request must include the recovery access_token as Bearer (received from the reset email link).
 * Requires: Authorization: Bearer <recovery_access_token>
 */
export async function resetPassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { password } = req.body as ResetPasswordInput

  const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
    password,
  })

  if (authErr) {
    void logFailure('auth.password_reset', req, authErr.message, { userId: req.user.id })
    mapAuthError(authErr, res)
    return
  }

  void logSuccess('auth.password_reset', req, { userId: req.user.id })

  success(res, { message: 'Password updated successfully.' })
}

/**
 * GET /auth/me
 * Returns the authenticated user's profile.
 * Fetches fresh data from Supabase rather than relying on the JWT payload alone.
 * Requires: Authorization: Bearer <access_token>
 */
export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { data, error: authErr } = await supabaseAdmin.auth.admin.getUserById(req.user.id)

  if (authErr || !data.user) {
    ApiErrors.notFound(res, 'User')
    return
  }

  success(res, formatUser(data.user))
}

/**
 * PATCH /auth/me
 * Updates the authenticated user's email and/or user_metadata.
 * Requires: Authorization: Bearer <access_token>
 */
export async function updateMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = req.body as UpdateMeInput

  const updates: Record<string, unknown> = {}
  if (body.email) updates.email = body.email
  if (body.user_metadata) updates.user_metadata = body.user_metadata

  const { data, error: authErr } = await supabaseAdmin.auth.admin.updateUserById(
    req.user.id,
    updates
  )

  if (authErr) {
    void logFailure('auth.profile_update', req, authErr.message, {
      userId: req.user.id,
      metadata: { fields: Object.keys(updates) },
    })
    mapAuthError(authErr, res)
    return
  }

  void logSuccess('auth.profile_update', req, {
    userId: req.user.id,
    metadata: { fields: Object.keys(updates), new_email: body.email },
  })

  success(res, formatUser(data.user))
}
