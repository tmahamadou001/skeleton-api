import type { Request, Response } from 'express'
import { success } from '../../utils/response'
import { supabase } from '../../config/supabase'
import { env } from '../../config/env'

export async function healthCheck(
  _req: Request,
  res: Response
): Promise<void> {
  // Check the Supabase connection
  let dbStatus: 'ok' | 'error' = 'ok'

  try {
    const { error } = await supabase
      .from('_health_check')
      .select('count')
      .limit(1)
      .maybeSingle()

    // A "table doesn't exist" error means the connection is OK
    // A network error means the connection is down
    if (error && error.code !== 'PGRST116' && error.code !== '42P01') {
      dbStatus = 'error'
    }
  } catch {
    dbStatus = 'error'
  }

  success(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    version: env.API_VERSION,
    services: {
      database: dbStatus,
    },
  })
}
