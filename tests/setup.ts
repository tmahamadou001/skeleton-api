// Set all required environment variables BEFORE any module imports
// This prevents env.ts validation from failing during tests
process.env['NODE_ENV'] = 'test'
process.env['PORT'] = '3001'
process.env['API_VERSION'] = 'v1'
process.env['CORS_ORIGINS'] = 'http://localhost:3000'
process.env['SUPABASE_URL'] = 'https://test.supabase.co'
process.env['SUPABASE_ANON_KEY'] = 'test-anon-key'
process.env['SUPABASE_SERVICE_ROLE_KEY'] = 'test-service-role-key'
process.env['RATE_LIMIT_WINDOW_MS'] = '900000'
process.env['RATE_LIMIT_MAX'] = '100'
process.env['SLOW_DOWN_DELAY_AFTER'] = '50'
process.env['SLOW_DOWN_DELAY_MS'] = '500'
