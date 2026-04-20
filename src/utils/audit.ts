import type { Request } from 'express'
import type { AuditLogEntry, AuditAction } from '../types/audit.types'
import { supabaseAdmin } from '../config/supabase'
import { logger } from '../middlewares/logger'

/**
 * Extract client IP from request
 * Handles proxies (X-Forwarded-For, X-Real-IP)
 */
function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for']
  if (forwarded) {
    const ips = typeof forwarded === 'string' ? forwarded.split(',') : forwarded
    const firstIp = ips[0]
    if (firstIp) return firstIp.trim()
  }
  return (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown'
}

/**
 * Write an audit log entry to the database
 * Non-blocking — failures are logged but don't interrupt the request
 */
export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from('audit_logs').insert({
      user_id: entry.user_id ?? null,
      action: entry.action,
      resource_type: entry.resource_type ?? null,
      resource_id: entry.resource_id ?? null,
      metadata: entry.metadata ?? null,
      ip_address: entry.ip_address ?? null,
      user_agent: entry.user_agent ?? null,
      status: entry.status,
      error_message: entry.error_message ?? null,
    })

    if (error) {
      logger.error({ err: error, entry }, 'Failed to write audit log')
    }
  } catch (err) {
    // Never throw — audit failures should not break the app
    logger.error({ err, entry }, 'Audit log write exception')
  }
}

/**
 * Helper to log a successful action
 */
export async function logSuccess(
  action: AuditAction,
  req: Request,
  options?: {
    userId?: string
    resourceType?: string
    resourceId?: string
    metadata?: Record<string, unknown>
  }
): Promise<void> {
  await writeAuditLog({
    user_id: options?.userId,
    action,
    resource_type: options?.resourceType,
    resource_id: options?.resourceId,
    metadata: options?.metadata,
    ip_address: getClientIp(req),
    user_agent: req.headers['user-agent'],
    status: 'success',
  })
}

/**
 * Helper to log a failed action
 */
export async function logFailure(
  action: AuditAction,
  req: Request,
  errorMessage: string,
  options?: {
    userId?: string
    resourceType?: string
    resourceId?: string
    metadata?: Record<string, unknown>
  }
): Promise<void> {
  await writeAuditLog({
    user_id: options?.userId,
    action,
    resource_type: options?.resourceType,
    resource_id: options?.resourceId,
    metadata: options?.metadata,
    ip_address: getClientIp(req),
    user_agent: req.headers['user-agent'],
    status: 'failure',
    error_message: errorMessage,
  })
}
