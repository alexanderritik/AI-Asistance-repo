/**
 * Usage: npx tsx scripts/fix-tests.ts <file-path>
 * Example: npx tsx scripts/fix-tests.ts src/routes/users.ts
 *
 * Runs the tests, captures failures, AI fixes the source file.
 */
import * as fs from 'fs'
import * as path from 'path'
import { execSync } from 'child_process'
import { llm } from '../lib/llm'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/fix-tests.ts <file-path>')
  process.exit(1)
}

async function main() {
  const fullPath = path.resolve(filePath)
  const fileContent = fs.readFileSync(fullPath, 'utf8')

  console.log('Running tests...')
  let testOutput = ''
  try {
    execSync('npm test', { encoding: 'utf8' })
    console.log('All tests pass. Nothing to fix.')
    return
  } catch (err: any) {
    testOutput = err.stdout ?? err.message
  }

  console.log('Tests failing. Asking AI to fix...')

  const fixed = await llm(
    [{
      role: 'user',
      content: `Fix the source file to make the failing tests pass.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Failing test output:
${testOutput}

Return ONLY the corrected file content. No explanation. No markdown fences.`,
    }],
    'You are a senior engineer. Fix the source code to make failing tests pass without modifying the tests.'
  )

  fs.writeFileSync(fullPath, fixed, 'utf8')
  console.log(`Fixed. Updated: ${filePath}`)
  console.log('Run npm test again to verify.')
}

main().catch(console.error)
