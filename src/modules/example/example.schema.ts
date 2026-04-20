import { z } from 'zod'

// Zod schemas — one per operation
// Used with the validate() middleware

export const createExampleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name cannot exceed 100 characters')
    .trim(),
})

export const updateExampleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name cannot exceed 100 characters')
    .trim()
    .optional(),
})

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid ID'),
})

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// Types inferred from Zod schemas
export type CreateExampleInput = z.infer<typeof createExampleSchema>
export type UpdateExampleInput = z.infer<typeof updateExampleSchema>
export type IdParam = z.infer<typeof idParamSchema>
export type PaginationQuery = z.infer<typeof paginationQuerySchema>
