import type { Request } from 'express'
import type { User } from '@supabase/supabase-js'

export interface AuthenticatedRequest extends Request {
  user: User
  token: string // The validated Bearer JWT — set by requireAuth
}

export interface OptionalAuthRequest extends Request {
  user?: User
}

// Supported roles — extend as needed for the project
export type UserRole = 'admin' | 'agent' | 'user'

// Key in user_metadata that stores the role
export const ROLE_METADATA_KEY = 'role'
