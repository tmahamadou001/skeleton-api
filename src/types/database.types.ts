/**
 * Supabase Database Types
 *
 * Auto-generate this file from your live schema:
 *   pnpm db:types
 *
 * Then use typed clients:
 *   import type { Database } from '../types/database.types'
 *   import { createClient } from '@supabase/supabase-js'
 *   createClient<Database>(url, key)
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          id: string
          user_id: string | null
          action: string
          resource_type: string | null
          resource_id: string | null
          metadata: Record<string, unknown> | null
          ip_address: string | null
          user_agent: string | null
          status: 'success' | 'failure'
          error_message: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          action: string
          resource_type?: string | null
          resource_id?: string | null
          metadata?: Record<string, unknown> | null
          ip_address?: string | null
          user_agent?: string | null
          status: 'success' | 'failure'
          error_message?: string | null
          created_at?: string
        }
        Update: {
          user_id?: string | null
          action?: string
          resource_type?: string | null
          resource_id?: string | null
          metadata?: Record<string, unknown> | null
          ip_address?: string | null
          user_agent?: string | null
          status?: 'success' | 'failure'
          error_message?: string | null
          created_at?: string
        }
      }
      [tableName: string]: {
        Row: Record<string, unknown>
        Insert: Record<string, unknown>
        Update: Record<string, unknown>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}
