import { Visitor } from 'oxc-parser';
import type { ParserState } from '../types';
import { analyzeImportDeclaration } from '../patterns/imports';
import { analyzeJSXElement } from '../patterns/jsx';
import {
  analyzeMemberExpression,
  analyzeVariableDeclaration,
} from '../patterns/variables';
import {
  analyzeLazyImport,
  analyzeDynamicImport,
} from '../patterns/lazy-dynamic';
import { memberPropertyName, nameOf } from '../utils/estree';

/** Records one file's import, JSX, alias and lazy-import patterns in `state`. */
export function visitProgram(program: any, state: ParserState): void {
  current = state;
  methodDepth = 0;

  // Imports first: the other analyzers look up the names they declare.
  for (const statement of program.body) {
    if (statement.type === 'ImportDeclaration') {
      analyzeImportDeclaration(statement, state);
    }
  }
  visitor.visit(program);
}

// Module state, because oxc compiles a visitor once and reuses it for every
// file. Visiting is synchronous, so two files never share it.
let current: ParserState;
/**
 * How many methods enclose the current node. Method bodies and decorators
 * aren't analyzed, except a constructor's.
 */
let methodDepth = 0;

const visitor = new Visitor({
  CallExpression(node) {
    if (methodDepth === 0 && isLazyCall(node)) analyzeLazyImport(node, current);
  },
  ImportExpression(node) {
    if (methodDepth === 0) analyzeDynamicImport(node, current);
  },
  VariableDeclaration(node) {
    if (methodDepth === 0) analyzeVariableDeclaration(node, current);
  },
  MemberExpression(node) {
    if (methodDepth === 0) analyzeMemberExpression(node, current);
  },
  JSXElement(node) {
    if (methodDepth === 0) analyzeJSXElement(node, current);
  },
  MethodDefinition(node) {
    if (node.kind !== 'constructor') methodDepth++;
  },
  'MethodDefinition:exit'(node) {
    if (node.kind !== 'constructor') methodDepth--;
  },
});

/** `lazy(…)` or `React.lazy(…)`. */
function isLazyCall({ callee }: any): boolean {
  return (
    nameOf(callee) === 'lazy' ||
    (nameOf(callee.object) === 'React' && memberPropertyName(callee) === 'lazy')
  );
}
