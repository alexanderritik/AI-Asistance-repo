import { Octokit } from '@octokit/rest'
import { config } from '../src/config'

const octokit = new Octokit({ auth: config.GITHUB_TOKEN })
const repo = { owner: config.GITHUB_OWNER, repo: config.GITHUB_REPO }

export async function getIssue(number: number) {
  const { data } = await octokit.issues.get({ ...repo, issue_number: number })
  return data
}

export async function createPR(opts: {
  title: string
  body: string
  head: string
  base?: string
}) {
  const { data } = await octokit.pulls.create({
    ...repo,
    title: opts.title,
    body: opts.body,
    head: opts.head,
    base: opts.base ?? 'main',
  })
  return data
}

export async function getPRDiff(prNumber: number) {
  const { data } = await octokit.pulls.get({
    ...repo,
    pull_number: prNumber,
    mediaType: { format: 'diff' },
  })
  return data as unknown as string
}

export async function commentOnPR(prNumber: number, body: string) {
  const { data } = await octokit.issues.createComment({
    ...repo,
    issue_number: prNumber,
    body,
  })
  return data
}
