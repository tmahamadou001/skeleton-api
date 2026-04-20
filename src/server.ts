import app from './app'
import { env } from './config/env'

const server = app.listen(env.PORT, () => {
  console.log(`
  ✅ Server started
  ─────────────────────────────────────────
  🌐 Environment   : ${env.NODE_ENV}
  🚀 Port          : ${env.PORT}
  📦 API Version   : ${env.API_VERSION}
  🔗 Local URL     : http://localhost:${env.PORT}
  🔗 Health check  : http://localhost:${env.PORT}/health
  ─────────────────────────────────────────
  `)
})

// Graceful shutdown — Railway / production
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received — shutting down gracefully...')
  server.close(() => {
    console.log('✅ Server closed cleanly')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received — shutting down gracefully...')
  server.close(() => {
    console.log('✅ Server closed cleanly')
    process.exit(0)
  })
})

export default server
