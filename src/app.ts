import express, { type Express } from 'express'
import { env } from './config/env'
import { applySecurityMiddlewares } from './middlewares/security'
import { applyLogger } from './middlewares/logger'
import { globalErrorHandler, notFoundHandler } from './middlewares/error'

// Router imports
import healthRouter from './modules/health/health.router'
import authRouter from './modules/auth/auth.router'
import exampleRouter from './modules/example/example.router'
import docsRouter from './modules/docs/docs.router'
// Add new module imports here

const app: Express = express()

// Base middlewares
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Request logger
applyLogger(app)

// Security
applySecurityMiddlewares(app)

// Routes
const API_PREFIX = `/api/${env.API_VERSION}`

app.use('/health', healthRouter)
app.use(`${API_PREFIX}/auth`, authRouter)
app.use(`${API_PREFIX}/examples`, exampleRouter)
// Add new module routes here
// Pattern: app.use(`${API_PREFIX}/module-name`, moduleRouter)

// Swagger UI — available in development only
if (env.NODE_ENV !== 'production') {
  app.use(`${API_PREFIX}/docs`, docsRouter)
}

// 404 + Global error handling
// ALWAYS last
app.use(notFoundHandler)
app.use(globalErrorHandler)

export default app
