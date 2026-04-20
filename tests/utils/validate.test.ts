import { describe, it, expect, vi } from 'vitest'
import type { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import { validate } from '../../src/utils/validate'

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    params: {},
    query: {},
    ...overrides,
  } as Request
}

function mockRes() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  }
  return res as unknown as Response
}

const next: NextFunction = vi.fn()

describe('validate()', () => {
  it('calls next() when data is valid', () => {
    const schema = { body: z.object({ name: z.string() }) }
    const middleware = validate(schema)
    const req = mockReq({ body: { name: 'Alice' } })
    const res = mockRes()

    middleware(req, res, next)

    expect(next).toHaveBeenCalled()
    expect(res.status).not.toHaveBeenCalled()
  })

  it('returns 422 when body is invalid', () => {
    const schema = { body: z.object({ name: z.string().min(1) }) }
    const middleware = validate(schema)
    const req = mockReq({ body: { name: '' } })
    const res = mockRes()

    middleware(req, res, next)

    expect(res.status).toHaveBeenCalledWith(422)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, error: 'Invalid data' })
    )
  })

  it('coerces and replaces req.body with parsed data', () => {
    const schema = { body: z.object({ count: z.coerce.number() }) }
    const middleware = validate(schema)
    const req = mockReq({ body: { count: '42' } })
    const res = mockRes()

    middleware(req, res, next)

    expect(req.body).toEqual({ count: 42 })
  })

  it('validates params', () => {
    const schema = { params: z.object({ id: z.string().uuid() }) }
    const middleware = validate(schema)
    const req = mockReq({ params: { id: 'not-a-uuid' } as never })
    const res = mockRes()

    middleware(req, res, next)

    expect(res.status).toHaveBeenCalledWith(422)
  })

  it('validates query', () => {
    const schema = { query: z.object({ page: z.coerce.number().min(1) }) }
    const middleware = validate(schema)
    const req = mockReq({ query: { page: '0' } })
    const res = mockRes()

    middleware(req, res, next)

    expect(res.status).toHaveBeenCalledWith(422)
  })
})
