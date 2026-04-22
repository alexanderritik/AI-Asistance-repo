// scripts/generate-swagger.ts
/**
 * Usage: npx tsx scripts/generate-swagger.ts <route-file>
 * Example: npx tsx scripts/generate-swagger.ts src/routes/users.ts
 *
 * Output: swagger-<name>.json
 * View: paste into https://editor.swagger.io
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/generate-swagger.ts <route-file>')
  process.exit(1)
}

async function main() {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))

  console.log(`Generating Swagger spec for ${filePath}...`)

  const raw = await llm(
    [{
      role: 'user',
      content: `Generate an OpenAPI 3.0 JSON spec for this Express route file.

Project: ${pkg.name} v${pkg.version}
File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Rules:
- Output valid OpenAPI 3.0 JSON (not YAML)
- Set servers[0].url to http://localhost:3000
- Infer request body schemas from the Zod validation you can see
- Include response schemas for 200/201, 400, and 404 where applicable
- Add a short description on each operation
- Tag operations by the filename without extension
- Return ONLY valid raw JSON, no explanation, no markdown fences`,
    }],
    'You are a backend engineer. Return only valid OpenAPI 3.0 JSON.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  JSON.parse(json) // validate early

  const outPath = path.resolve(`swagger-${base}.json`)
  fs.writeFileSync(outPath, json, 'utf8')
  console.log(`Done. Written to: swagger-${base}.json`)
  console.log(`View: paste into https://editor.swagger.io`)
}

main().catch(console.error)