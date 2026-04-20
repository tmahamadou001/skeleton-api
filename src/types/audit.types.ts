import type { Request } from 'express'
import type { User } from '@supabase/supabase-js'

// Audit event actions — extend as needed
export type AuditAction =
  | 'auth.register'
  | 'auth.login'
  | 'auth.logout'
  | 'auth.password_reset'
  | 'auth.profile_update'
  | 'user.create'
  | 'user.update'
  | 'user.delete'
  | 'resource.create'
  | 'resource.update'
  | 'resource.delete'
  | 'resource.read'

// Audit log entry structure
export interface AuditLogEntry {
  user_id?: string // null for anonymous actions (e.g., failed login attempts)
  action: AuditAction
  resource_type?: string // e.g., 'example', 'user', 'auth'
  resource_id?: string // e.g., UUID of the affected resource
  metadata?: Record<string, unknown> // Additional context (e.g., changed fields, IP)
  ip_address?: string
  user_agent?: string
  status: 'success' | 'failure'
  error_message?: string
  timestamp?: string // ISO 8601 — set by Supabase
}

// Request with audit context
export interface AuditableRequest extends Request {
  user?: User
  auditContext?: {
    action: AuditAction
    resourceType?: string
    resourceId?: string
    metadata?: Record<string, unknown>
  }
}
