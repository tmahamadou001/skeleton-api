import { mkdirSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'

const moduleName = process.argv[2]

if (!moduleName) {
  console.error('Usage: pnpm generate:module <module-name>')
  console.error('Example: pnpm generate:module users')
  process.exit(1)
}

if (!/^[a-z][a-z0-9-]*$/.test(moduleName)) {
  console.error('Module name must be lowercase, start with a letter, and only contain letters, numbers, or hyphens.')
  process.exit(1)
}

const pascal = moduleName
  .split('-')
  .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
  .join('')

const dir = join(process.cwd(), 'src', 'modules', moduleName)

if (existsSync(dir)) {
  console.error(`Module "${moduleName}" already exists at ${dir}`)
  process.exit(1)
}

mkdirSync(dir, { recursive: true })

const files: Record<string, string> = {
  [`${moduleName}.types.ts`]: `// Module-specific types — rename and extend as needed
export interface ${pascal}Item {
  id: string
  name: string
  createdAt: string
}

export interface Create${pascal}Dto {
  name: string
}

export interface Update${pascal}Dto {
  name?: string
}
`,

  [`${moduleName}.schema.ts`]: `import { z } from 'zod'

// Zod schemas — one per operation
// Used with the validate() middleware

export const create${pascal}Schema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name cannot exceed 100 characters')
    .trim(),
})

export const update${pascal}Schema = z.object({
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
export type Create${pascal}Input = z.infer<typeof create${pascal}Schema>
export type Update${pascal}Input = z.infer<typeof update${pascal}Schema>
export type IdParam = z.infer<typeof idParamSchema>
export type PaginationQuery = z.infer<typeof paginationQuerySchema>
`,

  [`${moduleName}.handler.ts`]: `import type { Request, Response } from 'express'
import type { AuthenticatedRequest } from '../auth/auth.types'
import type { Create${pascal}Input, Update${pascal}Input } from './${moduleName}.schema'
import { success, created, noContent, ApiErrors } from '../../utils/response'
import { supabaseAdmin } from '../../config/supabase'
import { logger } from '../../middlewares/logger'

const TABLE = '${moduleName}s'

// GET /${moduleName}s — paginated list (public)
export async function get${pascal}s(req: Request, res: Response): Promise<void> {
  const { page = 1, limit = 20 } = req.query as { page?: number; limit?: number }
  const from = (page - 1) * limit
  const to = from + limit - 1

  const { data, error, count } = await supabaseAdmin
    .from(TABLE)
    .select('*', { count: 'exact' })
    .range(from, to)
    .order('created_at', { ascending: false })

  if (error) {
    logger.error({ err: error }, 'get${pascal}s error')
    ApiErrors.internal(res)
    return
  }

  success(res, data, 200, { total: count ?? 0, page: Number(page), limit: Number(limit) })
}

// GET /${moduleName}s/:id — single item (public)
export async function get${pascal}ById(req: Request, res: Response): Promise<void> {
  const { id } = req.params

  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) {
    ApiErrors.notFound(res, '${pascal}')
    return
  }

  success(res, data)
}

// POST /${moduleName}s — create (authenticated)
export async function create${pascal}(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = req.body as Create${pascal}Input

  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .insert({ ...body, user_id: req.user.id })
    .select()
    .single()

  if (error) {
    logger.error({ err: error }, 'create${pascal} error')
    ApiErrors.internal(res)
    return
  }

  created(res, data)
}

// PATCH /${moduleName}s/:id — update (authenticated)
export async function update${pascal}(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params
  const body = req.body as Update${pascal}Input

  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .update({ ...body, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', req.user.id) // Security: only the owner can update
    .select()
    .single()

  if (error || !data) {
    ApiErrors.notFound(res, '${pascal}')
    return
  }

  success(res, data)
}

// DELETE /${moduleName}s/:id — delete (admin only)
export async function delete${pascal}(_req: Request, res: Response): Promise<void> {
  const { id } = _req.params

  const { error } = await supabaseAdmin.from(TABLE).delete().eq('id', id)

  if (error) {
    ApiErrors.notFound(res, '${pascal}')
    return
  }

  noContent(res)
}
`,

  [`${moduleName}.router.ts`]: `import { Router, type IRouter } from 'express'
import {
  get${pascal}s,
  get${pascal}ById,
  create${pascal},
  update${pascal},
  delete${pascal},
} from './${moduleName}.handler'
import { requireAuth, requireAdmin } from '../auth/auth.middleware'
import { validate } from '../../utils/validate'
import {
  create${pascal}Schema,
  update${pascal}Schema,
  idParamSchema,
  paginationQuerySchema,
} from './${moduleName}.schema'
import type { AuthenticatedRequest } from '../auth/auth.types'
import type { Request, Response, NextFunction } from 'express'

const router: IRouter = Router()

// Public routes
router.get('/', validate({ query: paginationQuerySchema }), get${pascal}s)
router.get('/:id', validate({ params: idParamSchema }), get${pascal}ById)

// Authenticated routes
router.post(
  '/',
  (req: Request, res: Response, next: NextFunction) =>
    requireAuth(req as AuthenticatedRequest, res, next),
  validate({ body: create${pascal}Schema }),
  (req: Request, res: Response) => create${pascal}(req as AuthenticatedRequest, res)
)

router.patch(
  '/:id',
  (req: Request, res: Response, next: NextFunction) =>
    requireAuth(req as AuthenticatedRequest, res, next),
  validate({ params: idParamSchema, body: update${pascal}Schema }),
  (req: Request, res: Response) => update${pascal}(req as AuthenticatedRequest, res)
)

// Admin routes
router.delete(
  '/:id',
  (req: Request, res: Response, next: NextFunction) =>
    requireAdmin(req as AuthenticatedRequest, res, next),
  validate({ params: idParamSchema }),
  delete${pascal}
)

export default router
`,
}

for (const [filename, content] of Object.entries(files)) {
  const filepath = join(dir, filename)
  writeFileSync(filepath, content, 'utf-8')
  console.log(`  ✅ Created ${filepath.replace(process.cwd() + '/', '')}`)
}

console.log(`
✨ Module "${moduleName}" created at src/modules/${moduleName}/

Next steps:
  1. Edit the files to match your domain logic
  2. Add the route to src/app.ts:

     import ${moduleName}Router from './modules/${moduleName}/${moduleName}.router'
     app.use(\`\${API_PREFIX}/${moduleName}s\`, ${moduleName}Router)
`)
