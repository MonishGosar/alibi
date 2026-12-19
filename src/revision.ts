import { execFileSync } from 'node:child_process'

// Resolve Git from the Linux system installation, independent of caller PATH.
export function cleanRevision(): string | undefined {
  const git = (...args: string[]) => execFileSync('/usr/bin/git', args, {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
  return git('status', '--porcelain') ? undefined : git('rev-parse', 'HEAD')
}
