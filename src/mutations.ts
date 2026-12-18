import * as ts from 'typescript/ast'
import { API } from 'typescript/sync'

export interface Mutation {
  id: string
  name: string
  from: string
  to: string
  line: number
  source: string
}

const operators: Record<string, string> = {
  '<': '<=', '<=': '<', '>': '>=', '>=': '>',
  '===': '!==', '!==': '===', '==': '!=', '!=': '==',
  '&&': '||', '||': '&&', '+': '-', '-': '+', '*': '/', '/': '*',
}

/** Each mutant is one edit against the original source, in syntax tree order. */
export function mutate(source: string): Mutation[] {
  const api = new API()
  try {
    const file = api.createSourceFile('subject.mjs', source).sourceFile
    const results: Mutation[] = []
    const seen = new Set([source])

    function edit(node: ts.Node, name: string, to: string) {
      const start = node.getStart()
      const next = source.slice(0, start) + to + source.slice(node.end)
      if (seen.has(next)) return
      seen.add(next)
      results.push({
        id: 'M' + String(results.length + 1).padStart(3, '0'),
        name, from: node.getText(), to,
        line: file.getLineAndCharacterOfPosition(start).line + 1,
        source: next,
      })
    }

    function visit(node: ts.Node): void {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
      // Don't change loop bounds or progress expressions. Iterable loops still
      // contain useful mutations, e.g. skipping duplicate entries in a Set.
      if (ts.isIterationStatement(node, false)) {
        if (ts.isForOfStatement(node) || ts.isForInStatement(node)) visit(node.statement)
        return
      }
      if (ts.isCallExpression(node)) {
        const callee = node.expression
        if (callee.kind === ts.SyntaxKind.ImportKeyword || callee.getText() === 'require') return
        if (ts.isPropertyAccessExpression(callee)) {
          const method = callee.name.text
          if (['sort', 'reverse', 'filter', 'toSorted', 'toReversed'].includes(method)) {
            edit(node, 'Drop ' + method, callee.expression.getText())
          }
          const key = node.arguments[0]
          if (key && ['get', 'has', 'set', 'add'].includes(method) && !ts.isSpreadElement(key)) {
            edit(key, 'Use constant ' + method + ' key', 'undefined')
          }
        }
      } else if (ts.isBinaryExpression(node)) {
        const op = node.operatorToken.getText()
        const replacement = operators[op]
        if (replacement) {
          // Keep adjacent tokens distinct, e.g. x+-y must not become x--y.
          const gap = source[node.operatorToken.end] === replacement ? ' ' : ''
          edit(node.operatorToken, 'Replace ' + op + ' with ' + replacement, replacement + gap)
        }
      } else if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
        edit(node, 'Remove negation', '(' + node.operand.getText() + ')')
      } else if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) {
        const test = ts.isIfStatement(node) ? node.expression : node.condition
        if (!ts.isBinaryExpression(test) && !ts.isPrefixUnaryExpression(test) && !ts.isBooleanLiteral(test)) {
          edit(test, 'Invert condition', '!(' + test.getText() + ')')
        }
      } else if (ts.isArrayLiteralExpression(node) && node.elements.length > 1 &&
                 !node.elements.some(e => ts.isOmittedExpression(e) || ts.isSpreadElement(e))) {
        const elements = node.elements.map(e => e.getText())
        if (elements.some((e, i) => e !== elements[elements.length - i - 1])) {
          edit(node, 'Reverse array order', '[' + elements.reverse().join(', ') + ']')
        }
      } else if (ts.isBooleanLiteral(node)) {
        edit(node, 'Flip boolean', node.kind === ts.SyntaxKind.TrueKeyword ? 'false' : 'true')
      } else if (ts.isNumericLiteral(node)) {
        const n = Number(node.text)
        if (Number.isFinite(n) && n + 1 !== n) edit(node, 'Increase number', String(n + 1))
      } else if (ts.isStringLiteral(node) && !ts.isExpressionStatement(node.parent)) {
        edit(node, 'Change string', node.text ? '""' : '"x"')
      }
      node.forEachChild(visit)
    }

    visit(file)
    return results
  } finally {
    api.close()
  }
}
