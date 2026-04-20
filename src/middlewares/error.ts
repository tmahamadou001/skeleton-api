import type {
  Request,
  Response,
  NextFunction,
  ErrorRequestHandler,
} from 'express'
import { env } from '../config/env'
import { error } from '../utils/response'
import { logger } from './logger'

// Global error handler
// Catches all unhandled errors thrown inside routes
export const globalErrorHandler: ErrorRequestHandler = (
  err: Error,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  logger.error({ err }, '❌ Unhandled error')

  // Do not expose error details in production
  const details =
    env.NODE_ENV === 'development'
      ? { stack: err.stack, message: err.message }
      : undefined

  error(res, 'Internal server error', 500, details)
}

// 404 handler — route not found
// Register AFTER all routes and BEFORE globalErrorHandler
export function notFoundHandler(
  req: Request,
  res: Response
): void {
  error(
    res,
    `Route not found: ${req.method} ${req.originalUrl}`,
    404
  )
}
