import { Router, type IRouter, type Request, type Response, type NextFunction } from 'express'
import {
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  getMe,
  updateMe,
} from './auth.handler'
import { requireAuth } from './auth.middleware'
import { validate } from '../../utils/validate'
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateMeSchema,
} from './auth.schema'
import type { AuthenticatedRequest } from './auth.types'

const router: IRouter = Router()

// ─── Public routes (no token required) ───────────────────────────────────────

// POST /auth/register — create account
router.post('/register', validate({ body: registerSchema }), register)

// POST /auth/login — sign in, receive access_token + refresh_token
router.post('/login', validate({ body: loginSchema }), login)

// POST /auth/refresh — exchange refresh_token for a new session
router.post('/refresh', validate({ body: refreshSchema }), refreshToken)

// POST /auth/forgot-password — send password reset email
router.post('/forgot-password', validate({ body: forgotPasswordSchema }), forgotPassword)

// ─── Authenticated routes (Bearer token required) ────────────────────────────

function auth(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req as AuthenticatedRequest, res, next)
}

// POST /auth/logout — revoke session server-side
router.post(
  '/logout',
  auth,
  (req: Request, res: Response) => logout(req as AuthenticatedRequest, res)
)

// POST /auth/reset-password — update password (Recovery token from email as Bearer)
router.post(
  '/reset-password',
  auth,
  validate({ body: resetPasswordSchema }),
  (req: Request, res: Response) => resetPassword(req as AuthenticatedRequest, res)
)

// GET /auth/me — get current user profile
router.get('/me', auth, (req: Request, res: Response) => getMe(req as AuthenticatedRequest, res))

// PATCH /auth/me — update email or user_metadata
router.patch(
  '/me',
  auth,
  validate({ body: updateMeSchema }),
  (req: Request, res: Response) => updateMe(req as AuthenticatedRequest, res)
)

export default router
