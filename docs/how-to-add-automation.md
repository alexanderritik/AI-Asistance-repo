# How to add a new automation to this repo

This guide covers everything from idea to working script to MCP tool.
Read it once end to end before you start.

---

## The mental model first

Before touching any code, understand the three layers:

```
mcp/index.ts      ← AI calls your tool by talking to the editor
scripts/          ← you call your tool by running a command
lib/              ← the actual logic, shared by both
```

You write the logic once in `lib/`. Then you expose it two ways — as a script
for manual use and as an MCP tool so the AI can call it. Same code, two entry points.

---

## Step 1 — Define what you want to automate

Write it out in plain English before touching any file. Answer these three questions:

**What triggers it?**
A file path, a PR number, a plain text description, or nothing?

**What does it do?**
Be specific. "Review a file" is too vague.
"Read a file, send it to the LLM with a review prompt, print the result to terminal" is correct.

**What does it produce?**
A file written to disk, a GitHub comment, a terminal output, a git commit?

Example:
```
Trigger:   a file path  (src/routes/users.ts)
Does:      reads the file, sends to LLM asking for security issues
Produces:  prints findings to terminal
Name:      security-check
```

---

## Step 2 — Check if you need a new lib function

Open `lib/` and check what already exists:

```
lib/llm.ts       call the LLM
lib/github.ts    create PR, get issue, get diff, post comment
lib/git.ts       branch, commit, push, current branch
lib/db.ts        run a postgres query
```

**If your script only needs what's already there — skip to Step 3.**

**If you need something new** — for example calling Slack, sending an email,
hitting an internal API — add it to `lib/` first as a thin wrapper.
No business logic here, just the API call.

```ts
// lib/slack.ts  — example of a new lib file
import { config } from '../src/config'

export async function postSlackMessage(channel: string, text: string) {
  await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.SLACK_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ channel, text }),
  })
}
```

> **Rule:** `lib/` files are thin wrappers only. No prompts, no business logic,
> no decisions. Just the call and return the result.

---

## Step 3 — Add env variables if needed

If your new lib needs a token or URL that doesn't exist yet:

**Add to `src/config.ts`:**
```ts
const schema = z.object({
  // ... existing vars
  SLACK_TOKEN: z.string(),  // add this
})
```

**Add to `.env.example`:**
```
SLACK_TOKEN=xoxb-your-token-here
```

**Add to `.env`** (your actual value, never committed):
```
SLACK_TOKEN=xoxb-real-token
```

**Add to `mcp.json`** so the MCP server picks it up:
```json
"env": {
  "SLACK_TOKEN": "${SLACK_TOKEN}"
}
```

Run `npm run check-env` after to confirm nothing is missing.

### Where to find common tokens

| Service | Where to get it |
|---|---|
| GitHub | github.com → Settings → Developer settings → Personal access tokens → `repo` scope |
| Anthropic | console.anthropic.com/settings/keys |
| OpenAI | platform.openai.com/api-keys |
| Slack | api.slack.com → Your Apps → OAuth & Permissions → Bot Token |
| Postgres | Your host dashboard (Supabase, Railway, Neon) or local connection string |

---

## Step 4 — Write the script

Create `scripts/your-task.ts`. Every script follows the same pattern:

```ts
/**
 * Usage: npx tsx scripts/security-check.ts <file-path>
 * Example: npx tsx scripts/security-check.ts src/routes/users.ts
 *
 * Reads a file and checks for security issues using AI.
 */
import * as fs from 'fs'
import * as path from 'path'
import { llm } from '../lib/llm'
// import whatever else you need from lib/

// 1. read args
const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: npx tsx scripts/security-check.ts <file-path>')
  process.exit(1)
}

async function main() {
  // 2. get inputs
  const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')

  // 3. call lib functions (never call APIs directly here)
  console.log(`Checking ${filePath} for security issues...`)
  const result = await llm(
    [{ role: 'user', content: `Check this file for security issues:\n\n${fileContent}` }],
    'You are a security engineer. Be specific about what you find and how to fix it.'
  )

  // 4. produce output
  console.log(result)
}

main().catch(console.error)
```

### Rules for scripts

- Always have a usage comment at the top
- Always validate `process.argv` and exit with a clear message if args are missing
- Only import from `lib/` — never import `octokit`, `pg`, `fetch` directly
- Wrap everything in `async function main()` and call it at the bottom

---

## Step 5 — Register in package.json

```json
"scripts": {
  "security-check": "tsx scripts/security-check.ts"
}
```

Test it manually before moving on:
```bash
npm run security-check src/routes/users.ts
```

---

## Step 6 — Add the MCP tool

Open `mcp/index.ts` and add your tool. Follow the same pattern as every other tool in the file:

```ts
server.tool(
  'security-check',
  {
    filePath: z.string().describe('File to check e.g. src/routes/users.ts'),
  },
  async ({ filePath }) => {
    const fileContent = fs.readFileSync(path.resolve(filePath), 'utf8')

    const result = await llm(
      [{ role: 'user', content: `Check this file for security issues:\n\n${fileContent}` }],
      'You are a security engineer. Be specific about what you find and how to fix it.'
    )

    return { content: [{ type: 'text' as const, text: result }] }
  }
)
```

### Rules for MCP tools

- **Name** must be lowercase with hyphens — this is what you say to the AI
- **Every parameter** needs a `.describe()` — this is what the AI reads to understand what to pass
- **Always return** `{ content: [{ type: 'text' as const, text: '...' }] }`
- **Never throw** unhandled errors — wrap risky operations in try/catch and return the error as text

### How the AI uses the description

The `.describe()` on each parameter is the only thing the AI reads when deciding
what to pass to your tool. Write it like you're explaining to a teammate:

```ts
// bad — AI doesn't know what format or what "file" means here
filePath: z.string().describe('file')

// good — AI knows exactly what to pass
filePath: z.string().describe('Relative path to the source file e.g. src/routes/users.ts')
```

---

## Step 7 — Write an eval

Create `evals/security-check.eval.ts`. Mock all external calls — evals must
run without real API keys or network access:

```ts
import { describe, it, expect, vi } from 'vitest'

vi.mock('../lib/llm', () => ({
  llm: async () => 'No critical issues found. Minor: sanitize input on line 12.',
}))

describe('security-check', () => {
  it('returns a non-empty result', async () => {
    const { llm } = await import('../lib/llm')
    const result = await llm([{ role: 'user', content: 'test' }])
    expect(result.length).toBeGreaterThan(0)
  })
})
```

Run it:
```bash
npm run evals
```

> Evals must pass before you open a PR. If the eval doesn't exist,
> the script can silently break when someone changes `lib/`.

---

## Step 8 — Update the README

Add your script to `README.md` following the exact same format as every other script:

~~~md
### `npm run security-check <file>`
AI checks a file for security vulnerabilities.
```bash
npm run security-check src/routes/users.ts
```
~~~

---

## Step 9 — Update AGENTS.md and .cursor/rules

Add a one-liner so AI coding tools know your new script and MCP tool exist.

In `.claude/instructions.md`:
```
- security-check → checks a source file for security issues
```

In `.cursor/rules`:
```
- security-check → checks a source file for security issues
```

This means when a teammate asks their editor "check this file for security
problems", the AI knows your tool exists and calls it.

---

## Full checklist

```
□ Defined trigger, action, and output in plain English
□ Checked lib/ — reused existing or added a new lib file
□ Added env vars to config.ts, .env.example, .env, and mcp.json
□ Ran npm run check-env — all green
□ Written scripts/your-task.ts — tested manually, works
□ Added to package.json scripts
□ Added server.tool() block to mcp/index.ts
□ Written evals/your-task.eval.ts — npm run evals passes
□ Updated README.md
□ Updated .claude/instructions.md and .cursor/rules
```

---

## Common mistakes

**Calling APIs directly in a script**
Always go through `lib/`. If `lib/` doesn't have what you need, add it there first.
A script that imports `Octokit` directly means two places own GitHub logic.

**Forgetting `.describe()` on MCP params**
The AI won't know what to pass. Every param needs a clear description.
This is the single most common reason an MCP tool doesn't get called correctly.

**Not validating process.argv**
Scripts without arg validation crash with confusing Node errors.
Always check, print usage, and `process.exit(1)` cleanly.

**Top-level await in mcp/index.ts**
The project uses CommonJS which doesn't support top-level await.
Always wrap `server.connect` in `async function main()` and call it at the bottom.

**Hardcoding tokens**
Never put real values in code. Always use `config.YOUR_VAR` which reads from `.env`.
`.env` is in `.gitignore` — `.env.example` is not.

**Skipping the eval**
No eval means the next person to change `lib/llm.ts` or `lib/github.ts`
won't know they broke your script until someone runs it in production.

---

## Quick reference — file locations

```
your logic          lib/your-lib.ts
your script         scripts/your-task.ts
your MCP tool       mcp/index.ts          (add server.tool() block)
your eval           evals/your-task.eval.ts
env var schema      src/config.ts
env var example     .env.example
env var actual      .env                  (never committed)
mcp env             mcp.json
editor instructions .claude/instructions.md
cursor rules        .cursor/rules
docs                README.md
```