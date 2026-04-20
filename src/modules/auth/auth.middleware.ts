import type { Response, NextFunction } from 'express'
import type {
  AuthenticatedRequest,
  OptionalAuthRequest,
} from './auth.types'
import { ROLE_METADATA_KEY } from './auth.types'
import { supabase } from '../../config/supabase'
import { ApiErrors } from '../../utils/response'

// Extract the Bearer token from request headers
function extractToken(req: AuthenticatedRequest | OptionalAuthRequest): string | null {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) return null
  return authHeader.slice(7)
}

// requireAuth — authenticated user required
// Attaches req.user (guaranteed non-null)
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req)

  if (!token) {
    ApiErrors.unauthorized(res)
    return
  }

  const { data, error } = await supabase.auth.getUser(token)

  if (error || !data.user) {
    ApiErrors.unauthorized(res)
    return
  }

  req.user = data.user
  req.token = token
  next()
}

// requireAdmin — admin role required
// Checks user_metadata.role === 'admin'
export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req)

  if (!token) {
    ApiErrors.unauthorized(res)
    return
  }

  const { data, error } = await supabase.auth.getUser(token)

  if (error || !data.user) {
    ApiErrors.unauthorized(res)
    return
  }

  const role = data.user.user_metadata?.[ROLE_METADATA_KEY]

  if (role !== 'admin') {
    ApiErrors.forbidden(res)
    return
  }

  req.user = data.user
  req.token = token
  next()
}

// optionalAuth — optional authentication
// Valid token -> req.user is set
// No token or invalid token -> req.user = undefined
// Never blocks the request
export async function optionalAuth(
  req: OptionalAuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req)

  if (!token) {
    next()
    return
  }

  const { data } = await supabase.auth.getUser(token)

  if (data.user) {
    req.user = data.user
  }

  next()
}
