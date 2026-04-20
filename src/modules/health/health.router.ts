import { Router, type IRouter } from 'express'
import { healthCheck } from './health.handler'

const router: IRouter = Router()

// GET /health
router.get('/', healthCheck)

export default router
