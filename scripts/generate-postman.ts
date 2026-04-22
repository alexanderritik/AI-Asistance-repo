// scripts/generate-postman.ts
/**
 * Usage: npx tsx scripts/generate-postman.ts <route-file>
 * Example: npx tsx scripts/generate-postman.ts src/routes/users.ts
 *
 * Output: postman-collection.json
 * Import: Postman → Import → Upload Files → postman-collection.json
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/generate-postman.ts <route-file>')
  process.exit(1)
}

async function main() {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')

  console.log(`Generating Postman collection for ${filePath}...`)

  const raw = await llm(
    [{
      role: 'user',
      content: `Generate a Postman Collection v2.1 JSON for this Express route file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Rules:
- Use {{base_url}} as the base URL variable (default: http://localhost:3000)
- Include realistic example request bodies based on the Zod schemas
- Include a happy path AND an error request per endpoint as separate items
- Add a short description on each request
- Return ONLY valid raw JSON, no explanation, no markdown fences`,
    }],
    'You are a backend engineer. Return only valid Postman Collection v2.1 JSON.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  JSON.parse(json) // validate early

  const outPath = path.resolve(`postman-${base}.json`)
  fs.writeFileSync(outPath, json, 'utf8')
  console.log(`Done. Written to: postman-${base}.json`)
  console.log(`Import: Postman → Import → Upload Files → postman-${base}.json`)
}

main().catch(console.error)