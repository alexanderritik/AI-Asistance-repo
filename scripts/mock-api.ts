// scripts/mock-api.ts
/**
 * Usage: npx tsx scripts/mock-api.ts <route-file>
 * Example: npx tsx scripts/mock-api.ts src/routes/users.ts
 *
 * Output: mocks/<name>.mock.json
 * Share with frontend team or use in tests
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/mock-api.ts <route-file>')
  process.exit(1)
}

async function main() {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')

  fs.mkdirSync('mocks', { recursive: true })

  console.log(`Generating mock responses for ${filePath}...`)

  const raw = await llm(
    [{
      role: 'user',
      content: `Generate realistic mock API responses for every endpoint in this route file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Output a JSON object where each key is "METHOD /path" and the value has:
- "success": { "status": 200 or 201, "body": realistic response }
- "error": { "status": 400 or 404, "body": realistic error }

Use real-looking data — actual names, emails, UUIDs, dates. Not "string" or "example".
Return ONLY valid raw JSON, no explanation, no markdown fences.`,
    }],
    'You are a backend engineer generating realistic mock data. Use real-looking values, not placeholders.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  const parsed = JSON.parse(json)

  const outPath = `mocks/${base}.mock.json`
  fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2), 'utf8')
  console.log(`Done. Written to: mocks/${base}.mock.json`)
  console.log(`Share with frontend team or use in tests`)
}

main().catch(console.error)