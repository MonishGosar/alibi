import { lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Commands that reopen runs accept local names, never URLs, options, or
// arbitrary paths. Check every existing component, including the final file.
export function childPath(root: string, ...names: string[]): string {
  let path = root
  for (const name of names) {
    if (typeof name !== 'string' || !/^[\w][\w.-]*$/.test(name)) {
      throw new Error('Expected a simple file or directory name')
    }
    path = join(path, name)
    if (lstatSync(path, {throwIfNoEntry: false})?.isSymbolicLink()) {
      throw new Error('Symbolic links are not allowed in run paths')
    }
  }
  return path
}

export function runDirectory(argument = 'runs/demo', allowEvidence = false): string {
  const [root, ...names] = argument.split('/')
  const recorded = allowEvidence && ['evidence/clean', 'evidence/crew', 'evidence/selector', 'evidence/tirion'].includes(argument)
  if ((root !== 'runs' && !recorded) || !names.length) {
    throw new Error('Choose a directory under runs/')
  }
  return childPath(resolve('.'), root, ...names)
}

export function targetDirectory(name: string, root = 'examples'): string {
  return childPath(resolve('.'), ...root.split('/'), name)
}
