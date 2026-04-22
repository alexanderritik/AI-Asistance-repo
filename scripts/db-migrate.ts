/**
 * Usage: npx tsx scripts/db-migrate.ts "<description>"
 * Example: npx tsx scripts/db-migrate.ts "add email and avatar_url columns to users"
 *
 * AI generates a SQL migration file from a plain English description.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const description = process.argv[2]
if (!description) {
  console.error('Usage: npx tsx scripts/db-migrate.ts "<description>"')
  process.exit(1)
}

async function main() {
  fs.mkdirSync('migrations', { recursive: true })

  // get next migration number
  const existing = fs.readdirSync('migrations').filter(f => f.endsWith('.sql'))
  const next = String(existing.length + 1).padStart(3, '0')
  const slug = description.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)
  const fileName = `migrations/${next}_${slug}.sql`

  console.log(`Generating migration for: "${description}"`)

  const sql = await llm(
    [{
      role: 'user',
      content: `Write a Postgres SQL migration file for this change:

"${description}"

Rules:
- Use IF NOT EXISTS / IF EXISTS guards so it is safe to re-run
- Include both the change and a commented-out rollback at the bottom
- Return ONLY the SQL, no explanation, no markdown fences`,
    }],
    'You are a senior backend engineer writing safe, idempotent Postgres migrations.'
  )

  fs.writeFileSync(path.resolve(fileName), sql, 'utf8')
  console.log(`Done. Migration written to: ${fileName}`)
  console.log(`Run it: psql $DATABASE_URL -f ${fileName}`)
}

main().catch(console.error)
