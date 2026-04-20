import pinoHttp from 'pino-http'
import type { Express } from 'express'
import { logger } from '../config/logger'

// Re-export logger so any module can import it from here
export { logger }

export function applyLogger(app: Express): void {
  app.use(
    pinoHttp({
      logger,
      // Do not log health check polling to reduce noise
      autoLogging: {
        ignore: (req) => req.url === '/health',
      },
    })
  )
}
