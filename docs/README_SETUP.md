# AI Assistance Repo Setup

Express + Postgres backend with AI-powered developer scripts that help every team write code faster.

---

## Setup

```bash
git clone your-repo && cd ai-assistance-repo
cp .env.example .env        # fill in your values (see Environment Variables below)
npm install
npm run check-env           # verify all env vars are set
psql $DATABASE_URL -f migrations/001_jobs.sql
npm run dev                 # start the server
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in these values.

### Postgres

| Variable | Example | Where to find it |
|---|---|---|
| `DATABASE_URL` | `postgres://user:pass@localhost:5432/mydb` | Your Postgres host dashboard (Supabase, Railway, Neon) or local connection string |

### GitHub

| Variable | Example | Where to find it |
|---|---|---|
| `GITHUB_TOKEN` | `ghp_xxxxxxxxxxxx` | github.com → Settings → Developer settings → Personal access tokens → Generate new token (classic) → tick `repo` scope |
| `GITHUB_OWNER` | `acme` | First part of your repo URL: github.com/**owner**/repo |
| `GITHUB_REPO` | `ai-assistance-repo` | Second part of your repo URL: github.com/owner/**repo** |

### AI Provider

| Variable | Example | Where to find it |
|---|---|---|
| `AI_PROVIDER` | `anthropic` or `openai` | Your choice — pick one |
| `AI_API_KEY` | `sk-ant-xxxx` or `sk-xxxx` | Anthropic: console.anthropic.com/settings/keys — OpenAI: platform.openai.com/api-keys |

### Server

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | Only change if 3000 is taken on your machine |

---

## Folder Structure

```
src/          Express server (server.ts) and config (config.ts)
lib/          Thin utilities — the only place external services are called
  db.ts         Postgres pool
  llm.ts        LLM call — swap provider here only
  github.ts     GitHub API wrapper
  git.ts        Git commands
scripts/      AI-powered developer scripts — one file per task
mcp/          MCP server — exposes all scripts as AI tools
evals/        Behavioral tests — always mock external calls
context/      The why — read before starting any feature
migrations/   SQL migration files
.claude/      Instructions for Claude Code
.cursor/      Rules for Cursor
```

---

## lib/ — What Each File Does

### `lib/llm.ts`
The only place in the repo that calls Anthropic or OpenAI.
Swap provider by changing `AI_PROVIDER` in `.env` — nothing else changes.

```ts
import { llm } from '../lib/llm'
const response = await llm(
  [{ role: 'user', content: 'your prompt here' }],
  'optional system prompt'
)
// response is a plain string
```

### `lib/github.ts`
Wrapper around the GitHub API.

```ts
import { getIssue, createPR, getPRDiff, commentOnPR } from '../lib/github'

const issue = await getIssue(42)
const pr    = await createPR({ title, body, head: 'feat/my-branch' })
const diff  = await getPRDiff(42)
await commentOnPR(42, 'review comment')
```

### `lib/git.ts`
Runs git commands from Node.

```ts
import { git } from '../lib/git'

const branch = git.currentBranch()
git.createBranch('fix/issue-42')
git.commitAll('fix: resolve issue #42')
git.push('fix/issue-42')
```

### `lib/db.ts`
Postgres connection pool.

```ts
import { query } from '../lib/db'
const users = await query<{ id: number; name: string }>(
  'SELECT * FROM users WHERE id = $1', [userId]
)
```

---

## Scripts — AI Developer Tools

### `npm run check-env`
Compares `.env` vs `.env.example` and warns about missing keys.
```bash
npm run check-env
```

---

### `npm run write-tests <file>`
AI writes a complete Vitest test file for any source file.
```bash
npm run write-tests src/routes/users.ts
# writes → src/routes/users.test.ts
```

---

### `npm run fix-tests <file>`
Runs tests, captures failures, AI fixes the source file.
```bash
npm run fix-tests src/routes/users.ts
```

---

### `npm run review-pr <pr-number>`
AI reviews a PR diff and posts a comment on GitHub.
```bash
npm run review-pr 42
```

---

### `npm run create-pr "<task>"`
Creates a branch, generates AI title + description, pushes branch, and opens the PR.
```bash
npm run create-pr "AB#243 Check-user-flag-feature"
# Creates branch: ab#243-check-user-flag-feature
# Opens PR with AI-generated title and description
```

---

### `npm run check-pr-ready`
Before opening a PR, AI checks everything: tests passing, no console.logs, no TODOs, types clean, linting passes, docs updated. Single command that gives you go/no-go.
```bash
npm run check-pr-ready
# Checks:
# ✅ TypeScript compilation
# ✅ Linting clean
# ✅ Tests passing
# ✅ No console.logs
# ✅ No TODOs/FIXMEs
# ✅ Documentation exists
# ✅ AI final review
```

---

### `npm run bug-fix <issue-number> <file>`
AI fixes the file based on the GitHub issue, commits on a new branch.
```bash
npm run bug-fix 42 src/routes/users.ts
# then: npm run create-pr "fix issue #42"
```

---

### `npm run suggest-refactor <file>`
AI reviews a file and suggests improvements before you open a PR.
```bash
npm run suggest-refactor src/routes/users.ts
```

---

### `npm run generate-postman <file>`
AI generates a Postman collection from your Express routes.
```bash
npm run generate-postman src/routes/users.ts
# → postman-users.json
# import: Postman → Import → Upload Files → postman-users.json
```

---

### `npm run generate-swagger <file>`
AI generates a Swagger/OpenAPI spec from your Express routes.
```bash
npm run generate-swagger src/routes/users.ts
# → swagger-users.json
# view: paste into https://editor.swagger.io
```

---

### `npm run mock-api <file>`
AI generates realistic mock response data for every endpoint in a route file.
```bash
npm run mock-api src/routes/users.ts
# → mocks/users.mock.json
# share with frontend team or use in tests
```

---

### `npm run explain-code <file>`
AI explains what a file does in plain English. Great for onboarding.
```bash
npm run explain-code src/worker.ts
```

---

### `npm run write-docs <file>`
AI writes API documentation to `docs/` from a route file.
```bash
npm run write-docs src/routes/users.ts
# writes → docs/users.md
```

---

### `npm run db-migrate "<description>"`
AI generates a SQL migration file from plain English.
```bash
npm run db-migrate "add avatar_url column to users"
# writes → migrations/002_add-avatar-url-column-to-users.sql
# run it: psql $DATABASE_URL -f migrations/002_...sql
```

---

## Typical Daily Workflow

```bash
# understand unfamiliar code
npm run explain-code src/routes/users.ts

# write your feature, then before opening a PR
npm run suggest-refactor src/routes/users.ts
npm run write-tests src/routes/users.ts
npm run fix-tests src/routes/users.ts

# make sure everything is ready
npm run check-pr-ready

# open the PR
npm run create-pr "add avatar upload to users"

# teammate reviews — AI adds a review comment
npm run review-pr 45

# need a db change
npm run db-migrate "add avatar_url to users"
psql $DATABASE_URL -f migrations/002_add-avatar-url-to-users.sql
```

---

## MCP — AI Tool Integration

All scripts in this repo are also available as MCP tools. This means instead of
running commands manually, you can just talk to your AI editor and it will call
the right tool automatically.

```
"review PR 42"                                    → calls review-pr
"write tests for src/routes/users.ts"             → calls write-tests
"add avatar_url column to users"                  → calls db-migrate
"is my PR ready?"                                 → calls check-pr-ready
"explain src/worker.ts"                           → calls explain-code
"generate postman for src/routes/users.ts"        → calls generate-postman
```

### Setup

The MCP server is in `mcp/index.ts`. It wraps every script as a tool using the
same `lib/` functions — no duplicated logic.

**Claude Code** — run:
```bash
claude mcp add ai-assistance-tools -- npx tsx mcp/index.ts
```

**Cursor / Windsurf / any MCP-compatible editor** — add to your editor's MCP settings:
```json
{
  "mcpServers": {
    "ai-assistance-tools": {
      "command": "npx",
      "args": ["tsx", "mcp/index.ts"],
      "env": {
        "DATABASE_URL": "${DATABASE_URL}",
        "GITHUB_TOKEN": "${GITHUB_TOKEN}",
        "GITHUB_OWNER": "${GITHUB_OWNER}",
        "GITHUB_REPO": "${GITHUB_REPO}",
        "AI_PROVIDER": "${AI_PROVIDER}",
        "AI_API_KEY": "${AI_API_KEY}"
      }
    }
  }
}
```

### Available MCP tools

| Tool | What you say | Same as |
|---|---|---|
| `review-pr` | "review PR 42" | `npm run review-pr 42` |
| `create-pr` | "create a PR for AB#243 add user auth" | `npm run create-pr "..."` |
| `bug-fix` | "fix issue 42 in src/routes/users.ts" | `npm run bug-fix 42 src/...` |
| `check-pr-ready` | "is my PR ready?" | `npm run check-pr-ready` |
| `write-tests` | "write tests for src/routes/users.ts" | `npm run write-tests src/...` |
| `fix-tests` | "fix failing tests in src/routes/users.ts" | `npm run fix-tests src/...` |
| `suggest-refactor` | "suggest improvements for src/routes/users.ts" | `npm run suggest-refactor src/...` |
| `explain-code` | "explain src/worker.ts" | `npm run explain-code src/...` |
| `write-docs` | "write docs for src/routes/users.ts" | `npm run write-docs src/...` |
| `generate-postman` | "generate postman for src/routes/users.ts" | `npm run generate-postman src/...` |
| `generate-swagger` | "generate swagger for src/routes/users.ts" | `npm run generate-swagger src/...` |
| `mock-api` | "generate mocks for src/routes/users.ts" | `npm run mock-api src/...` |
| `db-migrate` | "add avatar_url column to users" | `npm run db-migrate "..."` |

### Adding a new MCP tool

When you add a new script, also add it to `mcp/index.ts` following the same
pattern. See `docs/HOW-TO-ADD-AUTOMATION.md` for the full guide.

---

## Adding a New Script

1. Create `scripts/your-task.ts`
2. Add usage comment at the top
3. Use `lib/` only — never call external APIs directly in a script
4. Add to `package.json` scripts: `"your-task": "tsx scripts/your-task.ts"`
5. Add `server.tool()` block to `mcp/index.ts`

See `docs/HOW-TO-ADD-AUTOMATION.md` for the complete step-by-step guide.

## Adding a New Route

1. Create `src/routes/your-thing.ts`
2. Register in `src/server.ts`
3. `npm run write-docs src/routes/your-thing.ts`
4. `npm run write-tests src/routes/your-thing.ts`