import { Router, type IRouter } from 'express'
import {
  getExamples,
  getExampleById,
  createExample,
  updateExample,
  deleteExample,
} from './example.handler'
import { requireAuth, requireAdmin } from '../auth/auth.middleware'
import { validate } from '../../utils/validate'
import {
  createExampleSchema,
  updateExampleSchema,
  idParamSchema,
  paginationQuerySchema,
} from './example.schema'
import type { AuthenticatedRequest } from '../auth/auth.types'
import type { Request, Response, NextFunction } from 'express'

const router: IRouter = Router()

// Public routes
router.get(
  '/',
  validate({ query: paginationQuerySchema }),
  getExamples
)

router.get(
  '/:id',
  validate({ params: idParamSchema }),
  getExampleById
)

// Authenticated routes
router.post(
  '/',
  (req: Request, res: Response, next: NextFunction) =>
    requireAuth(req as AuthenticatedRequest, res, next),
  validate({ body: createExampleSchema }),
  (req: Request, res: Response) =>
    createExample(req as AuthenticatedRequest, res)
)

router.patch(
  '/:id',
  (req: Request, res: Response, next: NextFunction) =>
    requireAuth(req as AuthenticatedRequest, res, next),
  validate({ params: idParamSchema, body: updateExampleSchema }),
  (req: Request, res: Response) =>
    updateExample(req as AuthenticatedRequest, res)
)

// Admin routes
router.delete(
  '/:id',
  (req: Request, res: Response, next: NextFunction) =>
    requireAdmin(req as AuthenticatedRequest, res, next),
  validate({ params: idParamSchema }),
  deleteExample
)

export default router
