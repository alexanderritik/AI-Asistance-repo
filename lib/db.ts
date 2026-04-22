import { Pool } from 'pg'
import { config } from '../src/config'

export const db = new Pool({ connectionString: config.DATABASE_URL })

export async function query<T = unknown>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  const { rows } = await db.query(sql, params)
  return rows as T[]
}
