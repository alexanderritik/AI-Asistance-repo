/**
 * Usage: npx tsx scripts/explain-code.ts <file-path>
 * Example: npx tsx scripts/explain-code.ts src/worker.ts
 *
 * AI explains what a file does in plain English.
 * Useful for onboarding or understanding unfamiliar code.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/explain-code.ts <file-path>')
  process.exit(1)
}

async function main() {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')

  console.log(`Explaining ${filePath}...\n`)

  const explanation = await llm(
    [{
      role: 'user',
      content: `Explain what this file does in plain English.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Cover:
- What is the purpose of this file?
- What does each function/class do?
- What would break if this file was removed?
- Anything a new engineer should know before editing it?`,
    }],
    'You are a senior engineer explaining code to a new team member. Be clear and concise.'
  )

  console.log(explanation)
}

main().catch(console.error)
