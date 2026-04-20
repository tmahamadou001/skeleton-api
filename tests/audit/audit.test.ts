import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Request } from 'express'
import { logSuccess, logFailure } from '../../src/utils/audit'

// Mock supabaseAdmin
const mockInsert = vi.fn()
vi.mock('../../src/config/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
  supabaseAdmin: {
    from: vi.fn(() => ({
      insert: mockInsert,
    })),
  },
}))

// Mock logger
vi.mock('../../src/middlewares/logger', () => ({
  logger: {
    error: vi.fn(),
  },
}))

// Mock request helper
function mockRequest(overrides?: Partial<Request>): Request {
  return {
    headers: {
      'user-agent': 'test-agent',
    },
    socket: {
      remoteAddress: '127.0.0.1',
    },
    ...overrides,
  } as Request
}

beforeEach(() => {
  vi.clearAllMocks()
  mockInsert.mockResolvedValue({ error: null })
})

describe('Audit Log Utils', () => {
  describe('logSuccess()', () => {
    it('writes a success audit log with all fields', async () => {
      const req = mockRequest()

      await logSuccess('auth.login', req, {
        userId: 'user-123',
        resourceType: 'auth',
        resourceId: 'session-456',
        metadata: { email: 'test@example.com' },
      })

      expect(mockInsert).toHaveBeenCalledWith({
        user_id: 'user-123',
        action: 'auth.login',
        resource_type: 'auth',
        resource_id: 'session-456',
        metadata: { email: 'test@example.com' },
        ip_address: '127.0.0.1',
        user_agent: 'test-agent',
        status: 'success',
        error_message: null,
      })
    })

    it('extracts IP from X-Forwarded-For header', async () => {
      const req = mockRequest({
        headers: {
          'x-forwarded-for': '203.0.113.1, 198.51.100.1',
          'user-agent': 'test-agent',
        },
      })

      await logSuccess('auth.register', req, { userId: 'user-456' })

      const call = mockInsert.mock.calls[0][0]
      expect(call.ip_address).toBe('203.0.113.1')
    })

    it('handles missing optional fields gracefully', async () => {
      const req = mockRequest()

      await logSuccess('resource.read', req)

      expect(mockInsert).toHaveBeenCalledWith({
        user_id: null,
        action: 'resource.read',
        resource_type: null,
        resource_id: null,
        metadata: null,
        ip_address: '127.0.0.1',
        user_agent: 'test-agent',
        status: 'success',
        error_message: null,
      })
    })
  })

  describe('logFailure()', () => {
    it('writes a failure audit log with error message', async () => {
      const req = mockRequest()

      await logFailure('auth.login', req, 'Invalid credentials', {
        userId: 'user-789',
        metadata: { email: 'bad@example.com' },
      })

      expect(mockInsert).toHaveBeenCalledWith({
        user_id: 'user-789',
        action: 'auth.login',
        resource_type: null,
        resource_id: null,
        metadata: { email: 'bad@example.com' },
        ip_address: '127.0.0.1',
        user_agent: 'test-agent',
        status: 'failure',
        error_message: 'Invalid credentials',
      })
    })

    it('logs failure without userId for anonymous actions', async () => {
      const req = mockRequest()

      await logFailure('auth.register', req, 'Email already exists', {
        metadata: { email: 'duplicate@example.com' },
      })

      const call = mockInsert.mock.calls[0][0]
      expect(call.user_id).toBeNull()
      expect(call.status).toBe('failure')
      expect(call.error_message).toBe('Email already exists')
    })
  })

  describe('Error handling', () => {
    it('does not throw when database insert fails', async () => {
      mockInsert.mockResolvedValueOnce({ error: { message: 'DB error' } })

      const req = mockRequest()

      // Should not throw
      await expect(logSuccess('auth.login', req, { userId: 'user-123' })).resolves.toBeUndefined()
    })

    it('does not throw when insert throws an exception', async () => {
      mockInsert.mockRejectedValueOnce(new Error('Network error'))

      const req = mockRequest()

      // Should not throw
      await expect(logSuccess('auth.logout', req, { userId: 'user-456' })).resolves.toBeUndefined()
    })
  })
})
