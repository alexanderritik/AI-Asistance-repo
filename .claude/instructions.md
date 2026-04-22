# Instructions for Claude Code

## Stack
- Node.js + TypeScript
- Express for HTTP
- Postgres via `lib/db.ts`
- LLM via `lib/llm.ts` — never import openai/anthropic directly elsewhere

## Folder rules
- `src/` — Express server and config
- `lib/` — thin utilities (db, llm, github, git). No business logic.
- `scripts/` — developer automation scripts. One script per task.
- `evals/` — tests. Always mock external calls.
- `context/` — read this before starting any feature. It explains the why.

## Conventions
- New route → `src/routes/your-thing.ts`, register in `src/server.ts`
- New script → `scripts/your-task.ts`, add npm script in `package.json`
- Zod for all request validation
- Never call GitHub API or LLM directly in routes — use `lib/`

## Before opening a PR
- `npm test` must pass
- `npm run evals` must pass
