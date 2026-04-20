import type { Request, Response, NextFunction } from 'express'
import type { AuditAction } from '../types/audit.types'
import { logSuccess } from '../utils/audit'

/**
 * Middleware factory to automatically log successful actions
 * Usage:
 *   router.post('/resource', auditLog('resource.create'), handler)
 *
 * The audit log is written AFTER the response is sent (non-blocking)
 */
export function auditLog(
  action: AuditAction,
  options?: {
    resourceType?: string
    extractResourceId?: (req: Request) => string | undefined
    extractMetadata?: (req: Request, res: Response) => Record<string, unknown> | undefined
  }
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Hook into response finish event to log after the handler completes
    res.on('finish', () => {
      // Only log successful responses (2xx, 3xx)
      if (res.statusCode >= 200 && res.statusCode < 400) {
        const userId = (req as { user?: { id: string } }).user?.id
        const resourceId = options?.extractResourceId?.(req)
        const metadata = options?.extractMetadata?.(req, res)

        // Fire and forget — don't await
        void logSuccess(action, req, {
          userId,
          resourceType: options?.resourceType,
          resourceId,
          metadata,
        })
      }
    })

    next()
  }
}
