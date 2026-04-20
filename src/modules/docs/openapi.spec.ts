import { env } from '../../config/env'

const bearerAuth = {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
  },
}

const apiResponseSchema = {
  ApiResponse: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      data: { type: 'object' },
      error: { type: 'string' },
      details: { type: 'array', items: { type: 'object' } },
      meta: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
        },
      },
    },
  },
  ExampleItem: {
    type: 'object',
    required: ['id', 'name'],
    properties: {
      id: { type: 'string', format: 'uuid', example: '550e8400-e29b-41d4-a716-446655440000' },
      name: { type: 'string', example: 'My example item' },
      user_id: { type: 'string', format: 'uuid' },
      created_at: { type: 'string', format: 'date-time' },
      updated_at: { type: 'string', format: 'date-time' },
    },
  },
  AuthUser: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      email: { type: 'string', format: 'email' },
      email_confirmed: { type: 'boolean' },
      user_metadata: { type: 'object' },
      created_at: { type: 'string', format: 'date-time' },
    },
  },
  AuthSession: {
    type: 'object',
    properties: {
      access_token: { type: 'string', description: 'Short-lived JWT (~1 hour). Send as Bearer.' },
      refresh_token: { type: 'string', description: 'Long-lived token. Use to renew the session.' },
      expires_in: { type: 'integer', example: 3600 },
      token_type: { type: 'string', example: 'bearer' },
    },
  },
  AuthCredentials: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email', example: 'user@example.com' },
      password: { type: 'string', minLength: 8, example: 'Str0ngP@ss' },
    },
  },
}

export function buildOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Express API Skeleton',
      version: env.API_VERSION,
      description:
        'Production-ready modular Express API. Copy a module to add a new domain in seconds.',
      contact: {
        name: 'API Support',
      },
    },
    servers: [
      { url: `/api/${env.API_VERSION}`, description: 'Current environment' },
    ],
    components: {
      securitySchemes: bearerAuth,
      schemas: apiResponseSchema,
    },
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Health check',
          description: 'Returns server status and Supabase connectivity.',
          responses: {
            200: {
              description: 'Server is healthy',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      status: 'ok',
                      timestamp: '2024-01-01T00:00:00.000Z',
                      environment: 'production',
                      version: 'v1',
                      services: { database: 'ok' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register',
          description: 'Create a new account. If email confirmation is enabled, session will be null until the user confirms.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthCredentials' },
              },
            },
          },
          responses: {
            201: { description: 'Account created (user + session or null session if confirmation required)' },
            409: { description: 'Email already registered' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Login',
          description: 'Sign in with email + password. Returns access_token (JWT) and refresh_token.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthCredentials' },
              },
            },
          },
          responses: {
            200: {
              description: 'Authenticated',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      user: { id: 'uuid', email: 'user@example.com', email_confirmed: true },
                      session: { access_token: 'eyJ...', refresh_token: '...', expires_in: 3600, token_type: 'bearer' },
                    },
                  },
                },
              },
            },
            401: { description: 'Invalid credentials' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Logout',
          description: 'Revokes the current session server-side. The client should also discard stored tokens.',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'Signed out' },
            401: { description: 'Unauthorized' },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Auth'],
          summary: 'Refresh token',
          description: 'Exchange a refresh_token for a new access_token + refresh_token pair. The old refresh_token is invalidated after use.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['refresh_token'],
                  properties: { refresh_token: { type: 'string' } },
                },
              },
            },
          },
          responses: {
            200: { description: 'New session' },
            401: { description: 'Expired or invalid refresh token' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/auth/forgot-password': {
        post: {
          tags: ['Auth'],
          summary: 'Forgot password',
          description: 'Sends a password reset email. Always returns 200 to prevent email enumeration. The email link redirects to `redirect_to` with a recovery access_token.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    redirect_to: { type: 'string', format: 'uri', description: 'Frontend URL to redirect to after clicking the email link' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Always 200 — check your email' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/auth/reset-password': {
        post: {
          tags: ['Auth'],
          summary: 'Reset password',
          description: 'Update password. The Bearer token must be the recovery access_token received from the password reset email link.',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['password'],
                  properties: { password: { type: 'string', minLength: 8 } },
                },
              },
            },
          },
          responses: {
            200: { description: 'Password updated' },
            401: { description: 'Invalid or expired recovery token' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Get current user',
          description: 'Returns fresh profile data for the authenticated user.',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'User profile' },
            401: { description: 'Unauthorized' },
          },
        },
        patch: {
          tags: ['Auth'],
          summary: 'Update profile',
          description: 'Update the authenticated user\'s email and/or user_metadata.',
          security: [{ bearerAuth: [] }],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                    user_metadata: { type: 'object', example: { name: 'Alice' } },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Updated user' },
            401: { description: 'Unauthorized' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/examples': {
        get: {
          tags: ['Examples'],
          summary: 'List examples',
          description: 'Returns a paginated list of examples.',
          parameters: [
            { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
            { in: 'query', name: 'limit', schema: { type: 'integer', default: 20, maximum: 100 } },
          ],
          responses: {
            200: {
              description: 'Paginated list',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: [],
                    meta: { total: 0, page: 1, limit: 20 },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ['Examples'],
          summary: 'Create example',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name'],
                  properties: {
                    name: { type: 'string', minLength: 1, maxLength: 100, example: 'My item' },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: 'Created' },
            401: { description: 'Unauthorized' },
            422: { description: 'Validation error' },
          },
        },
      },
      '/examples/{id}': {
        get: {
          tags: ['Examples'],
          summary: 'Get example by ID',
          parameters: [
            { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
          ],
          responses: {
            200: { description: 'Example item' },
            404: { description: 'Not found' },
            422: { description: 'Invalid UUID' },
          },
        },
        patch: {
          tags: ['Examples'],
          summary: 'Update example',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
          ],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    name: { type: 'string', minLength: 1, maxLength: 100 },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Updated' },
            401: { description: 'Unauthorized' },
            404: { description: 'Not found' },
          },
        },
        delete: {
          tags: ['Examples'],
          summary: 'Delete example',
          description: 'Admin only.',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
          ],
          responses: {
            204: { description: 'Deleted' },
            401: { description: 'Unauthorized' },
            403: { description: 'Forbidden — admin role required' },
          },
        },
      },
    },
  }
}
