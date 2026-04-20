import type { Response } from 'express'
import type { ApiResponse } from '../types'

// Success response
export function success<T>(
  res: Response,
  data: T,
  statusCode: number = 200,
  meta?: ApiResponse<T>['meta']
): Response {
  const body: ApiResponse<T> = {
    success: true,
    data,
    ...(meta && { meta }),
  }
  return res.status(statusCode).json(body)
}

// Success response for resource creation (201)
export function created<T>(res: Response, data: T): Response {
  return success(res, data, 201)
}

// Success response with no content (204)
export function noContent(res: Response): Response {
  return res.status(204).send()
}

// Error response
export function error(
  res: Response,
  message: string,
  statusCode: number = 500,
  details?: unknown
): Response {
  const body: ApiResponse = {
    success: false,
    error: message,
    ...(details !== undefined && { details }),
  }
  return res.status(statusCode).json(body)
}

// Common HTTP error shortcuts
export const ApiErrors = {
  notFound: (res: Response, resource: string = 'Resource') =>
    error(res, `${resource} not found`, 404),

  unauthorized: (res: Response) =>
    error(res, 'Authentication required', 401),

  forbidden: (res: Response) =>
    error(res, 'Access denied', 403),

  badRequest: (res: Response, message: string) =>
    error(res, message, 400),

  conflict: (res: Response, message: string) =>
    error(res, message, 409),

  internal: (res: Response) =>
    error(res, 'Internal server error', 500),
} as const
