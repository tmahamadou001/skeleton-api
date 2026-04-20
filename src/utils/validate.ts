import type { Request, Response, NextFunction } from 'express'
import { ZodSchema, ZodError } from 'zod'
import { error } from './response'

// Validation error format
interface ValidationError {
  field: string
  message: string
}

// Format Zod errors into a readable list
function formatZodErrors(err: ZodError): ValidationError[] {
  return err.errors.map((e) => ({
    field: e.path.join('.'),
    message: e.message,
  }))
}

// Validation schema for an Express request
// Validates body, params and/or query based on the provided schema
interface RequestSchema {
  body?: ZodSchema
  params?: ZodSchema
  query?: ZodSchema
}

// Validation middleware
// Usage: router.post('/', validate({ body: mySchema }), handler)
export function validate(schema: RequestSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: ValidationError[] = []

    if (schema.body) {
      const result = schema.body.safeParse(req.body)
      if (!result.success) {
        errors.push(...formatZodErrors(result.error))
      } else {
        req.body = result.data
      }
    }

    if (schema.params) {
      const result = schema.params.safeParse(req.params)
      if (!result.success) {
        errors.push(...formatZodErrors(result.error))
      } else {
        req.params = result.data
      }
    }

    if (schema.query) {
      const result = schema.query.safeParse(req.query)
      if (!result.success) {
        errors.push(...formatZodErrors(result.error))
      } else {
        req.query = result.data as Record<string, string>
      }
    }

    if (errors.length > 0) {
      error(res, 'Invalid data', 422, errors)
      return
    }

    next()
  }
}
