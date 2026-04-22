/**
 * Usage: npx tsx scripts/write-docs.ts <file-path>
 * Example: npx tsx scripts/write-docs.ts src/routes/users.ts
 *
 * Reads a route file and writes API documentation in Markdown.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/write-docs.ts <file-path>')
  process.exit(1)
}

async function main() {
  const fullPath = path.resolve(filePath)
  const fileContent = fs.readFileSync(fullPath, 'utf8')

  const base = path.basename(filePath, path.extname(filePath))
  const docsPath = `docs/${base}.md`

  fs.mkdirSync('docs', { recursive: true })

  console.log(`Reading ${filePath}...`)
  console.log('Generating docs...')

  const docs = await llm(
    [{
      role: 'user',
      content: `Write API documentation in Markdown for this file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Include for each endpoint:
- Method and path
- Description
- Request body (if any) with field types
- Response format with example
- Error responses

Return only the Markdown content.`,
    }],
    'You are a technical writer producing clear, developer-friendly API documentation.'
  )

  fs.writeFileSync(docsPath, docs, 'utf8')
  console.log(`Done. Docs written to: ${docsPath}`)
}

main().catch(console.error)
