import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import supertest from 'supertest'

// ─── Mocks (hoisted before imports) ──────────────────────────────────────────

vi.mock('pino-http', () => ({
  default: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

// Mock supabase module — we control return values per test
const mockSignUp = vi.fn()
const mockSignIn = vi.fn()
const mockRefreshSession = vi.fn()
const mockResetPasswordForEmail = vi.fn()
const mockGetUser = vi.fn()
const mockAdminSignOut = vi.fn()
const mockAdminGetUser = vi.fn()
const mockAdminUpdateUser = vi.fn()

vi.mock('../../src/config/supabase', () => ({
  supabase: {
    auth: {
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
      resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
  },
  supabaseAdmin: {
    auth: {
      admin: {
        signOut: (...args: unknown[]) => mockAdminSignOut(...args),
        getUserById: (...args: unknown[]) => mockAdminGetUser(...args),
        updateUserById: (...args: unknown[]) => mockAdminUpdateUser(...args),
      },
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }),
  },
}))

// ─── Test fixtures ────────────────────────────────────────────────────────────

const MOCK_USER = {
  id: 'user-uuid-123',
  email: 'test@example.com',
  email_confirmed_at: '2024-01-01T00:00:00.000Z',
  user_metadata: { name: 'Test User' },
  app_metadata: { provider: 'email' },
  created_at: '2024-01-01T00:00:00.000Z',
  role: 'authenticated',
}

const MOCK_SESSION = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
}

let request: ReturnType<typeof supertest>

beforeAll(async () => {
  const { default: app } = await import('../../src/app')
  request = supertest(app)
})

beforeEach(() => {
  vi.clearAllMocks()
})

// ─── POST /auth/register ──────────────────────────────────────────────────────

describe('POST /api/v1/auth/register', () => {
  it('creates account and returns user + session when email confirmation is off', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: MOCK_USER, session: MOCK_SESSION },
      error: null,
    })

    const res = await request
      .post('/api/v1/auth/register')
      .send({ email: 'test@example.com', password: 'Str0ngP@ss' })

    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.data.user.id).toBe(MOCK_USER.id)
    expect(res.body.data.session.access_token).toBe(MOCK_SESSION.access_token)
    // password must never be echoed back
    expect(JSON.stringify(res.body)).not.toContain('Str0ngP@ss')
  })

  it('returns 201 with null session when email confirmation is required', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: MOCK_USER, session: null },
      error: null,
    })

    const res = await request
      .post('/api/v1/auth/register')
      .send({ email: 'test@example.com', password: 'Str0ngP@ss' })

    expect(res.status).toBe(201)
    expect(res.body.data.session).toBeNull()
    expect(res.body.data.message).toContain('confirm')
  })

  it('returns 409 when email is already registered', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'User already registered', status: 422, name: 'AuthApiError' },
    })

    const res = await request
      .post('/api/v1/auth/register')
      .send({ email: 'existing@example.com', password: 'Str0ngP@ss' })

    expect(res.status).toBe(409)
    expect(res.body.success).toBe(false)
  })

  it('returns 422 for missing fields', async () => {
    const res = await request.post('/api/v1/auth/register').send({ email: 'bad-email' })
    expect(res.status).toBe(422)
  })

  it('returns 422 for password shorter than 8 chars', async () => {
    const res = await request
      .post('/api/v1/auth/register')
      .send({ email: 'test@example.com', password: 'short' })
    expect(res.status).toBe(422)
  })
})

// ─── POST /auth/login ─────────────────────────────────────────────────────────

describe('POST /api/v1/auth/login', () => {
  it('returns user + session on valid credentials', async () => {
    mockSignIn.mockResolvedValueOnce({
      data: { user: MOCK_USER, session: MOCK_SESSION },
      error: null,
    })

    const res = await request
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'Str0ngP@ss' })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.data.session.access_token).toBeDefined()
    expect(res.body.data.session.refresh_token).toBeDefined()
    expect(res.body.data.session.expires_in).toBeDefined()
    // User metadata should be present
    expect(res.body.data.user.email).toBe(MOCK_USER.email)
    // app_metadata must NOT be exposed
    expect(res.body.data.user.app_metadata).toBeUndefined()
  })

  it('returns 401 for invalid credentials', async () => {
    mockSignIn.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials', status: 400, name: 'AuthApiError' },
    })

    const res = await request
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'WrongPass1' })

    expect(res.status).toBe(401)
    expect(res.body.success).toBe(false)
    // Must NOT distinguish between wrong email and wrong password
    expect(res.body.error).toBe('Invalid email or password.')
  })

  it('returns 422 for missing password', async () => {
    const res = await request.post('/api/v1/auth/login').send({ email: 'test@example.com' })
    expect(res.status).toBe(422)
  })
})

// ─── POST /auth/logout ────────────────────────────────────────────────────────

describe('POST /api/v1/auth/logout', () => {
  it('returns 200 and revokes the token', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })
    mockAdminSignOut.mockResolvedValueOnce({ error: null })

    const res = await request
      .post('/api/v1/auth/logout')
      .set('Authorization', 'Bearer mock-access-token')

    expect(res.status).toBe(200)
    expect(res.body.data.message).toContain('Signed out')
    expect(mockAdminSignOut).toHaveBeenCalledWith('mock-access-token')
  })

  it('returns 401 without a token', async () => {
    const res = await request.post('/api/v1/auth/logout')
    expect(res.status).toBe(401)
  })
})

// ─── POST /auth/refresh ───────────────────────────────────────────────────────

describe('POST /api/v1/auth/refresh', () => {
  it('returns a new session given a valid refresh_token', async () => {
    const newSession = { ...MOCK_SESSION, access_token: 'new-access-token' }
    mockRefreshSession.mockResolvedValueOnce({
      data: { session: newSession, user: MOCK_USER },
      error: null,
    })

    const res = await request
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: 'old-refresh-token' })

    expect(res.status).toBe(200)
    expect(res.body.data.session.access_token).toBe('new-access-token')
  })

  it('returns 401 for an expired or invalid refresh_token', async () => {
    mockRefreshSession.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'Invalid refresh token', status: 400, name: 'AuthApiError' },
    })

    const res = await request.post('/api/v1/auth/refresh').send({ refresh_token: 'expired-token' })

    expect(res.status).toBe(401)
  })

  it('returns 422 when refresh_token is missing', async () => {
    const res = await request.post('/api/v1/auth/refresh').send({})
    expect(res.status).toBe(422)
  })
})

// ─── POST /auth/forgot-password ───────────────────────────────────────────────

describe('POST /api/v1/auth/forgot-password', () => {
  it('always returns 200 (prevents email enumeration)', async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null })

    const res = await request
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'anyone@example.com' })

    expect(res.status).toBe(200)
    expect(res.body.data.message).toContain('reset link has been sent')
  })

  it('forwards an optional redirect_to URL to Supabase', async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null })

    await request.post('/api/v1/auth/forgot-password').send({
      email: 'user@example.com',
      redirect_to: 'https://myapp.com/reset-password',
    })

    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('user@example.com', {
      redirectTo: 'https://myapp.com/reset-password',
    })
  })

  it('returns 422 for invalid email', async () => {
    const res = await request.post('/api/v1/auth/forgot-password').send({ email: 'not-an-email' })
    expect(res.status).toBe(422)
  })
})

// ─── POST /auth/reset-password ────────────────────────────────────────────────

describe('POST /api/v1/auth/reset-password', () => {
  it('updates password when authenticated with recovery token', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })
    mockAdminUpdateUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })

    const res = await request
      .post('/api/v1/auth/reset-password')
      .set('Authorization', 'Bearer recovery-token')
      .send({ password: 'NewStr0ngP@ss' })

    expect(res.status).toBe(200)
    expect(res.body.data.message).toContain('updated')
    expect(mockAdminUpdateUser).toHaveBeenCalledWith(MOCK_USER.id, {
      password: 'NewStr0ngP@ss',
    })
  })

  it('returns 401 without a token', async () => {
    const res = await request.post('/api/v1/auth/reset-password').send({ password: 'NewP@ss123' })
    expect(res.status).toBe(401)
  })

  it('returns 422 for password under 8 chars', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })

    const res = await request
      .post('/api/v1/auth/reset-password')
      .set('Authorization', 'Bearer recovery-token')
      .send({ password: 'short' })

    expect(res.status).toBe(422)
  })
})

// ─── GET /auth/me ─────────────────────────────────────────────────────────────

describe('GET /api/v1/auth/me', () => {
  it('returns the user profile for a valid token', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })
    mockAdminGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })

    const res = await request
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer mock-access-token')

    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe(MOCK_USER.id)
    expect(res.body.data.email).toBe(MOCK_USER.email)
    expect(res.body.data.email_confirmed).toBe(true)
    // Sensitive fields must be absent
    expect(res.body.data.app_metadata).toBeUndefined()
  })

  it('returns 401 without a token', async () => {
    const res = await request.get('/api/v1/auth/me')
    expect(res.status).toBe(401)
  })
})

// ─── PATCH /auth/me ───────────────────────────────────────────────────────────

describe('PATCH /api/v1/auth/me', () => {
  it('updates user_metadata', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })
    const updatedUser = { ...MOCK_USER, user_metadata: { name: 'New Name' } }
    mockAdminUpdateUser.mockResolvedValueOnce({ data: { user: updatedUser }, error: null })

    const res = await request
      .patch('/api/v1/auth/me')
      .set('Authorization', 'Bearer mock-access-token')
      .send({ user_metadata: { name: 'New Name' } })

    expect(res.status).toBe(200)
    expect(res.body.data.user_metadata.name).toBe('New Name')
    expect(mockAdminUpdateUser).toHaveBeenCalledWith(MOCK_USER.id, {
      user_metadata: { name: 'New Name' },
    })
  })

  it('returns 422 when body is empty', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: MOCK_USER }, error: null })

    const res = await request
      .patch('/api/v1/auth/me')
      .set('Authorization', 'Bearer mock-access-token')
      .send({})

    expect(res.status).toBe(422)
  })

  it('returns 401 without a token', async () => {
    const res = await request.patch('/api/v1/auth/me').send({ user_metadata: { name: 'X' } })
    expect(res.status).toBe(401)
  })
})
