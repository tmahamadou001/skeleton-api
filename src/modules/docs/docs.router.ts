import { Router, type IRouter } from 'express'
import swaggerUi from 'swagger-ui-express'
import { buildOpenApiSpec } from './openapi.spec'

const router: IRouter = Router()

const spec = buildOpenApiSpec()

router.use('/', swaggerUi.serve)
router.get('/', swaggerUi.setup(spec, { customSiteTitle: 'Express API Skeleton — Docs' }))

// Expose the raw JSON spec for client generation tools
router.get('/json', (_req, res) => {
  res.json(spec)
})

export default router
