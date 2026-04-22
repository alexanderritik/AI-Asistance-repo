/**
 * Usage: npx tsx scripts/bug-fix.ts <issue-number> <file-path>
 * Example: npx tsx scripts/bug-fix.ts 42 src/routes/users.ts
 *
 * Fetches the GitHub issue, reads the file, AI fixes it, commits on a new branch.
 * Run create-pr script after to open the PR.
 */
import * as fs from 'fs'
import * as path from 'path'
import { getIssue } from '../lib/github'
import { git } from '../lib/git'
import { llm } from '../lib/llm'

const issueNumber = Number(process.argv[2])
const filePath = process.argv[3]

if (!issueNumber || !filePath) {
  console.error('Usage: npx tsx scripts/bug-fix.ts <issue-number> <file-path>')
  process.exit(1)
}

async function main() {
  console.log(`Fetching issue #${issueNumber}...`)
  const issue = await getIssue(issueNumber)
  console.log(`Issue: ${issue.title}`)

  const fullPath = path.resolve(filePath)
  const fileContent = fs.readFileSync(fullPath, 'utf8')

  console.log('Asking LLM to fix the bug...')
  const fixed = await llm(
    [{
      role: 'user',
      content: `Fix the bug described in this issue.

Issue: ${issue.title}
Details: ${issue.body ?? 'none'}

File (${filePath}):
${fileContent}

Return ONLY the corrected file content. No explanation. No markdown fences.`,
    }],
    'You are a senior engineer. Fix the bug precisely without changing unrelated code.'
  )

  fs.writeFileSync(fullPath, fixed, 'utf8')
  console.log(`File updated: ${filePath}`)

  const branch = `fix/issue-${issueNumber}`
  git.createBranch(branch)
  git.commitAll(`fix: resolve issue #${issueNumber} - ${issue.title}`)
  console.log(`Committed on branch: ${branch}`)
  console.log(`Next: npm run create-pr "fix issue #${issueNumber}"`)
}

main().catch(console.error)
