/**
 * Usage: npx tsx scripts/create-pr.ts "<task description>"
 * Example: npx tsx scripts/create-pr.ts "AB#243 Check-user-flag-feature"
 *
 * Creates a branch, generates PR title + body, pushes branch, and opens the PR.
 */
import { createPR } from '../lib/github'
import { git } from '../lib/git'
import { llm } from '../lib/llm'

const task = process.argv[2]
if (!task) {
  console.error('Usage: npx tsx scripts/create-pr.ts "<task description>"')
  process.exit(1)
}

async function main() {
  const currentBranch = git.currentBranch()
  console.log(`Current branch: ${currentBranch}`)

  // Format branch name: "AB#243 Check-user-flag-feature" -> "AB#243-Check-user-flag-feature"
  const branchName = task
    .replace(/\s+/g, '-')           // Replace spaces with dashes
    .replace(/[^a-zA-Z0-9#\-]/g, '') // Remove special chars except # and -
    .toLowerCase()

  console.log(`Creating branch: ${branchName}`)
  git.createBranch(branchName)

  console.log('Generating PR title and description...')
  const response = await llm(
    [{
      role: 'user',
      content: `Write a GitHub PR title and description for this task: "${task}"
Branch name: ${branchName}

Respond in exactly this format:
TITLE: <title>
BODY:
<body>`,
    }],
    'You are a senior engineer writing clear, concise pull request descriptions.'
  )

  const title = response.match(/TITLE:\s*(.+)/)?.[1]?.trim() ?? task
  const body = response.match(/BODY:\n([\s\S]+)/)?.[1]?.trim() ?? ''

  console.log(`Title: ${title}`)
  console.log('Pushing branch...')
  git.push(branchName)

  console.log('Opening PR...')
  const pr = await createPR({ title, body, head: branchName })

  console.log(`Done. PR opened: ${pr.html_url}`)
}

main().catch(console.error)
