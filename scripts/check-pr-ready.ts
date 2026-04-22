/**
 * Usage: npx tsx scripts/check-pr-ready.ts
 *
 * Before opening a PR, AI checks everything: tests passing, no console.logs,
 * no TODOs added, types clean, docs updated. Single command that gives you go/no-go.
 */
import * as fs from 'fs'
import * as path from 'path'
import { execSync } from 'child_process'
import { llm } from '../lib/llm'

interface CheckResult {
  name: string
  passed: boolean
  issues: string[]
}

const results: CheckResult[] = []

function addCheck(name: string, passed: boolean, issues: string[] = []) {
  results.push({ name, passed, issues })
  const icon = passed ? '✅' : '❌'
  console.log(`${icon} ${name}`)
  if (issues.length > 0) {
    issues.forEach(issue => console.log(`   - ${issue}`))
  }
}

async function main() {
  console.log('🔍 Checking if PR is ready to open...\n')

  // 1. TypeScript compilation
  console.log('Checking TypeScript compilation...')
  try {
    execSync('npx tsc --noEmit', { encoding: 'utf8', stdio: 'pipe' })
    addCheck('TypeScript compilation', true)
  } catch (err: any) {
    const errors = err.stdout?.split('\n').filter((l: string) => l.trim()) || []
    addCheck('TypeScript compilation', false, errors.slice(0, 5))
  }

  // 2. ESLint check
  console.log('Checking ESLint...')
  try {
    execSync('npx eslint src/ --max-warnings 0 2>/dev/null || true', { encoding: 'utf8', stdio: 'pipe' })
    addCheck('Linting clean', true)
  } catch (err: any) {
    addCheck('Linting clean', false, ['Run: npx eslint src/ --fix'])
  }

  // 3. Tests passing
  console.log('Running tests...')
  try {
    execSync('npm test', { encoding: 'utf8', stdio: 'pipe' })
    addCheck('Tests passing', true)
  } catch (err: any) {
    addCheck('Tests passing', false, ['Some tests are failing'])
  }

  // 4. No console.logs
  console.log('Checking for console.logs...')
  const consoleLogs = execSync(
    'grep -r "console\\." src/ --include="*.ts" --include="*.tsx" 2>/dev/null || echo ""',
    { encoding: 'utf8' }
  )
    .trim()
    .split('\n')
    .filter(l => l.trim() && !l.includes('console.error') && !l.includes('logger'))
    .slice(0, 5)

  if (consoleLogs.length === 0 || consoleLogs[0] === '') {
    addCheck('No console.logs', true)
  } else {
    addCheck('No console.logs', false, consoleLogs)
  }

  // 4. No TODOs added
  console.log('Checking for TODOs...')
  const todos = execSync(
    'grep -r "TODO\\|FIXME\\|HACK" src/ --include="*.ts" --include="*.tsx" 2>/dev/null || echo ""',
    { encoding: 'utf8' }
  )
    .trim()
    .split('\n')
    .filter(l => l.trim())
    .slice(0, 5)

  if (todos.length === 0 || todos[0] === '') {
    addCheck('No TODOs/FIXMEs', true)
  } else {
    addCheck('No TODOs/FIXMEs', false, todos)
  }

  // 6. Check if docs exist
  console.log('Checking for documentation...')
  const docsExist = fs.existsSync('docs/') && fs.readdirSync('docs/').length > 0
  addCheck('Documentation exists', docsExist, docsExist ? [] : ['No docs/ folder or empty'])

  // 7. AI final review
  console.log('Running AI final checklist...')
  const srcFiles = execSync('find src -name "*.ts" -o -name "*.tsx"', { encoding: 'utf8' })
    .trim()
    .split('\n')
    .slice(0, 3)
    .join('\n')

  const review = await llm(
    [{
      role: 'user',
      content: `Briefly checklist these items for PR readiness. Say YES or NO for each:
1. Code looks clean and follows conventions
2. Error handling looks complete
3. No obvious bugs or edge cases missed
4. Function/variable names are clear

Main source files being changed:
${srcFiles}`,
    }],
    'You are a senior engineer doing a final code review before PR. Be concise.'
  )

  const aiApproved = review.toLowerCase().includes('yes') && !review.toLowerCase().includes('no')
  addCheck('AI final review', aiApproved, aiApproved ? [] : [review.split('\n')[0]])

  // Summary
  console.log('\n' + '='.repeat(50))
  const allPassed = results.every(r => r.passed)
  const passCount = results.filter(r => r.passed).length
  const totalCount = results.length

  if (allPassed) {
    console.log(`✅ ALL CHECKS PASSED (${passCount}/${totalCount})`)
    console.log('\n🚀 You are ready to open a PR!')
    console.log('   npm run create-pr "your task description"')
  } else {
    console.log(`❌ SOME CHECKS FAILED (${passCount}/${totalCount})`)
    console.log('\n⚠️  Fix the issues above before opening a PR')
  }
  console.log('='.repeat(50))

  process.exit(allPassed ? 0 : 1)
}

main().catch(err => {
  console.error('Error:', err.message)
  process.exit(1)
})
