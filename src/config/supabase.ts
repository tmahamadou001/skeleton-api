import { createClient } from '@supabase/supabase-js'
import { env } from './env'

// Anon client — respects RLS policies
// Use for standard user-scoped operations
export const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

// Service role client — bypasses RLS
// WARNING: server-side only, never expose to the client
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)
