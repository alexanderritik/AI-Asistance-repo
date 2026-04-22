/**
 * Usage: npx tsx scripts/suggest-refactor.ts <file-path>
 * Example: npx tsx scripts/suggest-refactor.ts src/routes/users.ts
 *
 * AI reviews a file and suggests improvements before you open a PR.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/suggest-refactor.ts <file-path>')
  process.exit(1)
}

async function main() {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')

  console.log(`Analysing ${filePath}...\n`)

  const suggestions = await llm(
    [{
      role: 'user',
      content: `Review this file and suggest improvements.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Focus on:
- Bugs or edge cases not handled
- Missing error handling
- Code that could be simplified
- Performance issues
- Anything that will cause problems as the codebase grows

Be specific — reference line numbers or function names where possible.`,
    }],
    'You are a senior engineer doing a pre-PR self-review. Be direct and specific.'
  )

  console.log(suggestions)
}

main().catch(console.error)
