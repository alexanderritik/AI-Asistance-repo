/**
 * Usage: npx tsx scripts/check-env.ts
 *
 * Compares .env.example against .env and warns about missing or extra keys.
 * Run this when onboarding or after pulling new changes.
 */
import * as fs from 'fs'

function parseEnvKeys(content: string): string[] {
  return content
    .split('\n')
    .filter(line => line.trim() && !line.startsWith('#'))
    .map(line => line.split('=')[0].trim())
}

function main() {
  if (!fs.existsSync('.env.example')) {
    console.error('.env.example not found')
    process.exit(1)
  }

  if (!fs.existsSync('.env')) {
    console.error('.env not found — copy .env.example and fill in values')
    process.exit(1)
  }

  const exampleKeys = parseEnvKeys(fs.readFileSync('.env.example', 'utf8'))
  const envKeys = parseEnvKeys(fs.readFileSync('.env', 'utf8'))

  const missing = exampleKeys.filter(k => !envKeys.includes(k))
  const extra = envKeys.filter(k => !exampleKeys.includes(k))

  if (missing.length === 0 && extra.length === 0) {
    console.log('✓ .env is in sync with .env.example')
    return
  }

  if (missing.length > 0) {
    console.log('\nMissing in .env (required):')
    missing.forEach(k => console.log(`  - ${k}`))
  }

  if (extra.length > 0) {
    console.log('\nIn .env but not in .env.example (consider adding):')
    extra.forEach(k => console.log(`  + ${k}`))
  }

  if (missing.length > 0) process.exit(1)
}

main()
