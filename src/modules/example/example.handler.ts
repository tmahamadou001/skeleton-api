import type { Request, Response } from 'express'
import type { AuthenticatedRequest } from '../auth/auth.types'
import type { CreateExampleInput, UpdateExampleInput } from './example.schema'
import { success, created, noContent, ApiErrors } from '../../utils/response'
import { supabaseAdmin } from '../../config/supabase'
import { logger } from '../../middlewares/logger'

// GET /examples — paginated list (public)
export async function getExamples(
  req: Request,
  res: Response
): Promise<void> {
  const { page = 1, limit = 20 } = req.query as {
    page?: number
    limit?: number
  }

  const from = (page - 1) * limit
  const to = from + limit - 1

  const { data, error, count } = await supabaseAdmin
    .from('examples')
    .select('*', { count: 'exact' })
    .range(from, to)
    .order('created_at', { ascending: false })

  if (error) {
    logger.error({ err: error }, 'getExamples error')
    ApiErrors.internal(res)
    return
  }

  success(res, data, 200, {
    total: count ?? 0,
    page: Number(page),
    limit: Number(limit),
  })
}

// GET /examples/:id — single item (public)
export async function getExampleById(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = req.params

  const { data, error } = await supabaseAdmin
    .from('examples')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) {
    ApiErrors.notFound(res, 'Example')
    return
  }

  success(res, data)
}

// POST /examples — create (authenticated)
export async function createExample(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const body = req.body as CreateExampleInput

  const { data, error } = await supabaseAdmin
    .from('examples')
    .insert({ ...body, user_id: req.user.id })
    .select()
    .single()

  if (error) {
    logger.error({ err: error }, 'createExample error')
    ApiErrors.internal(res)
    return
  }

  created(res, data)
}

// PATCH /examples/:id — update (authenticated)
export async function updateExample(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params
  const body = req.body as UpdateExampleInput

  const { data, error } = await supabaseAdmin
    .from('examples')
    .update({ ...body, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', req.user.id) // Security: only the owner can update
    .select()
    .single()

  if (error || !data) {
    ApiErrors.notFound(res, 'Example')
    return
  }

  success(res, data)
}

// DELETE /examples/:id — delete (admin only)
export async function deleteExample(
  _req: Request,
  res: Response
): Promise<void> {
  const { id } = _req.params

  const { error } = await supabaseAdmin
    .from('examples')
    .delete()
    .eq('id', id)

  if (error) {
    ApiErrors.notFound(res, 'Example')
    return
  }

  noContent(res)
}
