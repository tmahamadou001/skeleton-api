import { describe, it, expect, vi, beforeAll } from 'vitest'
import supertest from 'supertest'

// Mock Supabase before importing app to avoid real network calls
vi.mock('../src/config/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
  },
  supabaseAdmin: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      range: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
  },
}))

// Mock pino-http to avoid log noise in tests
vi.mock('pino-http', () => ({
  default: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

let app: typeof import('../src/app').default

beforeAll(async () => {
  const module = await import('../src/app')
  app = module.default
})

describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const res = await supertest(app).get('/health')

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.data.status).toBe('ok')
    expect(res.body.data.environment).toBe('test')
    expect(res.body.data.services).toHaveProperty('database')
  })
})

describe('404 handler', () => {
  it('returns 404 for unknown routes', async () => {
    const res = await supertest(app).get('/api/v1/nonexistent')

    expect(res.status).toBe(404)
    expect(res.body.success).toBe(false)
    expect(res.body.error).toContain('Route not found')
  })
})
