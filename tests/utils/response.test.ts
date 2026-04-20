import { describe, it, expect, vi } from 'vitest'
import type { Response } from 'express'
import { success, created, noContent, error, ApiErrors } from '../../src/utils/response'

function mockRes() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  }
  return res as unknown as Response
}

describe('success()', () => {
  it('returns 200 with success body', () => {
    const res = mockRes()
    success(res, { id: '1' })
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: '1' } })
  })

  it('includes meta when provided', () => {
    const res = mockRes()
    success(res, [], 200, { total: 42, page: 1, limit: 20 })
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [],
      meta: { total: 42, page: 1, limit: 20 },
    })
  })
})

describe('created()', () => {
  it('returns 201', () => {
    const res = mockRes()
    created(res, { id: '2' })
    expect(res.status).toHaveBeenCalledWith(201)
  })
})

describe('noContent()', () => {
  it('returns 204', () => {
    const res = mockRes()
    noContent(res)
    expect(res.status).toHaveBeenCalledWith(204)
    expect(res.send).toHaveBeenCalled()
  })
})

describe('error()', () => {
  it('returns error body with correct status', () => {
    const res = mockRes()
    error(res, 'Something went wrong', 400)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Something went wrong' })
  })

  it('includes details when provided', () => {
    const res = mockRes()
    error(res, 'Invalid data', 422, [{ field: 'name', message: 'Required' }])
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Invalid data',
      details: [{ field: 'name', message: 'Required' }],
    })
  })
})

describe('ApiErrors', () => {
  it('notFound returns 404', () => {
    const res = mockRes()
    ApiErrors.notFound(res, 'User')
    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ success: false, error: 'User not found' })
  })

  it('unauthorized returns 401', () => {
    const res = mockRes()
    ApiErrors.unauthorized(res)
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('forbidden returns 403', () => {
    const res = mockRes()
    ApiErrors.forbidden(res)
    expect(res.status).toHaveBeenCalledWith(403)
  })

  it('internal returns 500', () => {
    const res = mockRes()
    ApiErrors.internal(res)
    expect(res.status).toHaveBeenCalledWith(500)
  })
})
