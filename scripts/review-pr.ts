/**
 * Usage: npx tsx scripts/review-pr.ts <pr-number>
 * Example: npx tsx scripts/review-pr.ts 42
 *
 * Fetches the PR diff and posts an AI review as a comment.
 */
import { getPRDiff, commentOnPR } from '../lib/github'
import { llm } from '../lib/llm'

const prNumber = Number(process.argv[2])
if (!prNumber) {
  console.error('Usage: npx tsx scripts/review-pr.ts <pr-number>')
  process.exit(1)
}

async function main() {
  console.log(`Fetching diff for PR #${prNumber}...`)
  const diff = await getPRDiff(prNumber)

  console.log('Asking LLM to review...')
  const review = await llm(
    [{ role: 'user', content: `Review this code diff:\n\n${diff}` }],
    'You are a senior engineer. Give a concise, actionable code review. Focus on bugs, missing error handling, and anything unclear.'
  )

  console.log('Posting comment to GitHub...')
  await commentOnPR(prNumber, `**AI Review**\n\n${review}`)

  console.log(`Done. Comment posted to PR #${prNumber}`)
}

main().catch(console.error)
