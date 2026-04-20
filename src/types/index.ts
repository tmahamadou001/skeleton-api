import type { Request } from 'express'
import type { User } from '@supabase/supabase-js'

// Authenticated request — user is guaranteed non-null
// after the requireAuth middleware
export interface AuthenticatedRequest extends Request {
  user: User
}

// Request with optional auth — user may be undefined
export interface OptionalAuthRequest extends Request {
  user?: User
}

// Standardised API response format
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  details?: unknown
  meta?: {
    total?: number
    page?: number
    limit?: number
  }
}

// Common pagination parameters
export interface PaginationParams {
  page: number
  limit: number
}
