/**
 * Usage: npx tsx scripts/write-tests.ts <file-path>
 * Example: npx tsx scripts/write-tests.ts src/routes/users.ts
 *
 * Reads a file and writes a test file for it using AI.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/write-tests.ts <file-path>')
  process.exit(1)
}

async function main() {
  const fullPath = path.resolve(filePath)
  const fileContent = fs.readFileSync(fullPath, 'utf8')

  const ext = path.extname(filePath)
  const base = filePath.replace(ext, '')
  const testPath = `${base}.test${ext}`

  console.log(`Reading ${filePath}...`)
  console.log('Writing tests...')

  const tests = await llm(
    [{
      role: 'user',
      content: `Write a complete test file for this TypeScript file using Vitest.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Rules:
- Use vitest (describe, it, expect, vi)
- Mock all external dependencies (db, llm, github, etc.)
- Cover happy path and error cases
- Return ONLY the test file content, no explanation, no markdown fences`,
    }],
    'You are a senior engineer writing thorough, realistic tests. Focus on behaviour not implementation.'
  )

  fs.writeFileSync(path.resolve(testPath), tests, 'utf8')
  console.log(`Done. Tests written to: ${testPath}`)
}

main().catch(console.error)
