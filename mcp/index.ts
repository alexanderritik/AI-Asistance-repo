import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { getPRDiff, commentOnPR, createPR, getIssue } from '../lib/github'
import { llm } from '../lib/llm'
import { git } from '../lib/git'
import * as fs from 'fs'
import * as path from 'path'
import { execSync } from 'child_process'

const server = new McpServer({
  name: 'ai-assistance-tools',
  version: '1.0.0',
})

// ─── Schemas ──────────────────────────────────────────────────────────────────

const prNumberSchema = { prNumber: z.number().describe('The PR number to review') }
const taskSchema = { task: z.string().describe('Task description e.g. "AB#243 add user auth"') }
const bugFixSchema = {
  issueNumber: z.number().describe('GitHub issue number'),
  filePath: z.string().describe('Relative file path e.g. src/routes/users.ts'),
}
const filePathSchema = { filePath: z.string().describe('Relative file path e.g. src/routes/users.ts') }
const descriptionSchema = { description: z.string().describe('e.g. "add avatar_url column to users"') }

// ─── PR & Git ─────────────────────────────────────────────────────────────────
server.tool('review-pr', prNumberSchema, async ({ prNumber }) => {
  const diff = await getPRDiff(prNumber)
  const review = await llm(
    [{ role: 'user', content: `Review this code diff:\n\n${diff}` }],
    'You are a senior engineer doing a concise, actionable code review. Focus on bugs, missing error handling, and anything unclear.'
  )
  await commentOnPR(prNumber, `**AI Review**\n\n${review}`)
  return { content: [{ type: 'text' as const, text: `Review posted on PR #${prNumber}` }] }
})

server.tool('create-pr', taskSchema, async ({ task }) => {
  const branch = task.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  git.createBranch(branch)

  const response = await llm(
    [{
      role: 'user',
      content: `Write a GitHub PR title and description for this task: "${task}"
Branch: ${branch}

Respond in exactly this format:
TITLE: <title>
BODY:
<body>`,
    }],
    'You are a senior engineer writing clear, concise pull request descriptions.'
  )

  const title = response.match(/TITLE:\s*(.+)/)?.[1]?.trim() ?? task
  const body = response.match(/BODY:\n([\s\S]+)/)?.[1]?.trim() ?? ''

  git.push(branch)
  const pr = await createPR({ title, body, head: branch })
  return { content: [{ type: 'text' as const, text: `PR opened: ${pr.html_url}` }] }
})

server.tool('bug-fix', bugFixSchema, async ({ issueNumber, filePath }) => {
  const issue = await getIssue(issueNumber)
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')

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

  fs.writeFileSync(path.resolve(filePath), fixed, 'utf8')
  const branch = `fix/issue-${issueNumber}`
  git.createBranch(branch)
  git.commitAll(`fix: resolve issue #${issueNumber} - ${issue.title}`)

  return { content: [{ type: 'text' as const, text: `Fixed and committed on branch ${branch}. Run create-pr to open the PR.` }] }
})

server.tool('check-pr-ready', {}, async () => {
  const results: string[] = []

  const run = (label: string, cmd: string) => {
    try {
      execSync(cmd, { encoding: 'utf8' })
      results.push(`✅ ${label}`)
      return true
    } catch (err: any) {
      results.push(`❌ ${label}\n${err.stdout ?? err.message}`)
      return false
    }
  }

  run('TypeScript compilation', 'npx tsc --noEmit')
  run('Linting', 'npx eslint src --ext .ts')
  run('Tests', 'npm test')

  try {
    const out = execSync('grep -rn "console\\.log" src/', { encoding: 'utf8' })
    if (out.trim()) results.push(`⚠️  console.logs found:\n${out.trim()}`)
    else results.push('✅ No console.logs')
  } catch { results.push('✅ No console.logs') }

  try {
    const out = execSync('grep -rn "TODO\\|FIXME" src/', { encoding: 'utf8' })
    if (out.trim()) results.push(`⚠️  TODOs found:\n${out.trim()}`)
    else results.push('✅ No TODOs')
  } catch { results.push('✅ No TODOs') }

  const diff = execSync('git diff HEAD', { encoding: 'utf8' })
  const aiReview = await llm(
    [{ role: 'user', content: `Final check — is this diff ready to merge?\n\n${diff}` }],
    'You are a senior engineer doing a final pre-merge check. Be direct. Say if it is ready or what needs fixing.'
  )
  results.push(`\n🤖 AI final review:\n${aiReview}`)

  return { content: [{ type: 'text' as const, text: results.join('\n') }] }
})

// ─── Code Quality ─────────────────────────────────────────────────────────────

server.tool('write-tests', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const testPath = filePath.replace(/\.ts$/, '.test.ts')

  const tests = await llm(
    [{
      role: 'user',
      content: `Write a complete Vitest test file for this TypeScript file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Rules:
- Use vitest (describe, it, expect, vi)
- Mock all external dependencies
- Cover happy path and error cases
- Return ONLY the test file content, no explanation, no markdown fences`,
    }],
    'You are a senior engineer writing thorough, realistic tests.'
  )

  fs.writeFileSync(path.resolve(testPath), tests, 'utf8')
  return { content: [{ type: 'text' as const, text: `Tests written to ${testPath}` }] }
})

server.tool('fix-tests', filePathSchema, async ({ filePath }) => {
  let testOutput = ''
  try {
    execSync('npm test', { encoding: 'utf8' })
    return { content: [{ type: 'text' as const, text: 'All tests pass. Nothing to fix.' }] }
  } catch (err: any) {
    testOutput = err.stdout ?? err.message
  }

  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const fixed = await llm(
    [{
      role: 'user',
      content: `Fix the source file to make the failing tests pass.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Failing output:
${testOutput}

Return ONLY the corrected file content. No explanation. No markdown fences.`,
    }],
    'Fix the source code to make failing tests pass without modifying the tests.'
  )

  fs.writeFileSync(path.resolve(filePath), fixed, 'utf8')
  return { content: [{ type: 'text' as const, text: `Fixed ${filePath}. Run tests again to verify.` }] }
})

server.tool('suggest-refactor', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const suggestions = await llm(
    [{
      role: 'user',
      content: `Review this file and suggest improvements.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Focus on bugs, edge cases, missing error handling, performance issues, anything that will cause problems as the codebase grows. Reference line numbers where possible.`,
    }],
    'You are a senior engineer doing a pre-PR self-review. Be direct and specific.'
  )
  return { content: [{ type: 'text' as const, text: suggestions }] }
})

server.tool('explain-code', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const explanation = await llm(
    [{
      role: 'user',
      content: `Explain what this file does in plain English.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Cover: purpose, what each function does, what breaks if removed, what a new engineer should know before editing.`,
    }],
    'You are a senior engineer explaining code to a new team member. Be clear and concise.'
  )
  return { content: [{ type: 'text' as const, text: explanation }] }
})

// ─── Docs & API Contracts ─────────────────────────────────────────────────────

server.tool('write-docs', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')
  fs.mkdirSync('docs', { recursive: true })

  const docs = await llm(
    [{
      role: 'user',
      content: `Write API documentation in Markdown for this route file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Include per endpoint: method, path, description, request body, response format with example, error responses.`,
    }],
    'You are a technical writer producing clear developer-friendly API documentation.'
  )

  const outPath = `docs/${base}.md`
  fs.writeFileSync(outPath, docs, 'utf8')
  return { content: [{ type: 'text' as const, text: `Docs written to ${outPath}` }] }
})

server.tool('generate-postman', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')

  const raw = await llm(
    [{
      role: 'user',
      content: `Generate a Postman Collection v2.1 JSON for this Express route file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Rules:
- Use {{base_url}} variable (default: http://localhost:3000)
- Include realistic example request bodies from the Zod schemas
- Include a happy path AND error request per endpoint
- Return ONLY valid raw JSON, no explanation, no markdown fences`,
    }],
    'Return only valid Postman Collection v2.1 JSON.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  JSON.parse(json)
  const outPath = `postman-${base}.json`
  fs.writeFileSync(outPath, json, 'utf8')
  return { content: [{ type: 'text' as const, text: `Postman collection written to ${outPath}. Import: Postman → Import → Upload Files.` }] }
})

server.tool('generate-swagger', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))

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
- servers[0].url = http://localhost:3000
- Infer schemas from Zod validation
- Include 200/201, 400, 404 responses
- Return ONLY valid raw JSON, no explanation, no markdown fences`,
    }],
    'Return only valid OpenAPI 3.0 JSON.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  JSON.parse(json)
  const outPath = `swagger-${base}.json`
  fs.writeFileSync(outPath, json, 'utf8')
  return { content: [{ type: 'text' as const, text: `Swagger spec written to ${outPath}. View at https://editor.swagger.io` }] }
})

server.tool('mock-api', filePathSchema, async ({ filePath }) => {
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')
  const base = path.basename(filePath, '.ts')
  fs.mkdirSync('mocks', { recursive: true })

  const raw = await llm(
    [{
      role: 'user',
      content: `Generate realistic mock API responses for every endpoint in this route file.

File: ${filePath}
\`\`\`typescript
${fileContent}
\`\`\`

Output a JSON object where each key is "METHOD /path" with:
- "success": { "status": 200 or 201, "body": realistic response }
- "error": { "status": 400 or 404, "body": realistic error }

Use real-looking data — actual names, emails, UUIDs, dates.
Return ONLY valid raw JSON, no explanation, no markdown fences.`,
    }],
    'Generate realistic mock data. Use real-looking values, not placeholders.'
  )

  const json = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  const parsed = JSON.parse(json)
  const outPath = `mocks/${base}.mock.json`
  fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2), 'utf8')
  return { content: [{ type: 'text' as const, text: `Mocks written to ${outPath}` }] }
})

// ─── Database ─────────────────────────────────────────────────────────────────

server.tool('db-migrate', descriptionSchema, async ({ description }) => {
  fs.mkdirSync('migrations', { recursive: true })

  const existing = fs.readdirSync('migrations').filter((f: string) => f.endsWith('.sql'))
  const next = String(existing.length + 1).padStart(3, '0')
  const slug = description.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)
  const fileName = `migrations/${next}_${slug}.sql`

  const sql = await llm(
    [{
      role: 'user',
      content: `Write a Postgres SQL migration for: "${description}"

Rules:
- Use IF NOT EXISTS / IF EXISTS guards so it is safe to re-run
- Include a commented-out rollback at the bottom
- Return ONLY the SQL, no explanation, no markdown fences`,
    }],
    'You are a senior backend engineer writing safe, idempotent Postgres migrations.'
  )

  fs.writeFileSync(path.resolve(fileName), sql, 'utf8')
  return { content: [{ type: 'text' as const, text: `Migration written to ${fileName}\nRun it: psql $DATABASE_URL -f ${fileName}` }] }
})

// ─── Start ────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch(console.error)
