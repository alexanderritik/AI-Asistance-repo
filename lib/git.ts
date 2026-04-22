import { execSync } from 'child_process'

function run(cmd: string) {
  return execSync(cmd, { encoding: 'utf8' }).trim()
}

export const git = {
  currentBranch: () => run('git rev-parse --abbrev-ref HEAD'),
  createBranch: (name: string) => run(`git checkout -b ${name}`),
  commitAll: (message: string) => {
    run('git add .')
    run(`git commit -m "${message}"`)
  },
  push: (branch: string) => run(`git push origin ${branch}`),
  diff: () => run('git diff HEAD~1'),
}
