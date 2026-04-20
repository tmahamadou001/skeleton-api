import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import slowDown from 'express-slow-down'
import type { Express } from 'express'
import { env } from '../config/env'
import { error } from '../utils/response'

// Applies all security middlewares to the app
export function applySecurityMiddlewares(app: Express): void {

  // Helmet — secure HTTP headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          // Adjust CSP directives to match the project needs
        },
      },
    })
  )

  // CORS — allowed origins from .env
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Postman)
        if (!origin) {
          callback(null, true)
          return
        }
        if (env.CORS_ORIGINS.includes(origin)) {
          callback(null, true)
        } else {
          callback(new Error(`CORS origin not allowed: ${origin}`))
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  )

  // Slow down — progressively delay before blocking
  app.use(
    slowDown({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      delayAfter: env.SLOW_DOWN_DELAY_AFTER,
      delayMs: (hits) => hits * env.SLOW_DOWN_DELAY_MS,
    })
  )

  // Global rate limit — blocks after N requests
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, res) => {
        error(
          res,
          'Too many requests, please try again in a few minutes',
          429
        )
      },
    })
  )
}

// Factory to create a custom rate limiter for a specific route
// Usage: router.post('/upload', createRateLimiter(10, 60_000), handler)
export function createRateLimiter(
  max: number,
  windowMs: number = 60_000
) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      error(res, 'Too many requests on this endpoint', 429)
    },
  })
}
