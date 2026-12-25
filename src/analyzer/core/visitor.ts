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
  skipDepth = 0;

  // Imports first: the other analyzers look up the names they declare.
  analyzeImports(program.body, state);
  visitor.visit(program);
}

function analyzeImports(statements: any[], state: ParserState): void {
  for (const statement of statements) {
    if (statement.type === 'ImportDeclaration') {
      analyzeImportDeclaration(statement, state);
    }
  }
}

// Module state, because oxc compiles a visitor once and reuses it for every
// file. Visiting is synchronous, so two files never share it.
let current: ParserState;
/**
 * Method functions and method decorators, which aren't analyzed. A
 * constructor's function is, and so is every method's computed key.
 */
const skipped = new WeakSet<object>();
/** How many `skipped` nodes enclose the current one. */
let skipDepth = 0;

function enterSkippable(node: object): void {
  if (skipped.has(node)) skipDepth++;
}

function exitSkippable(node: object): void {
  if (skipped.has(node)) skipDepth--;
}

const visitor = new Visitor({
  CallExpression(node) {
    if (skipDepth === 0 && isLazyCall(node)) analyzeLazyImport(node, current);
  },
  ImportExpression(node) {
    if (skipDepth === 0) analyzeDynamicImport(node, current);
  },
  VariableDeclaration(node) {
    if (skipDepth === 0) analyzeVariableDeclaration(node, current);
  },
  MemberExpression(node) {
    if (skipDepth === 0) analyzeMemberExpression(node, current);
  },
  JSXElement(node) {
    if (skipDepth === 0) analyzeJSXElement(node, current);
  },
  // `declare module 'x' { import … }`
  TSModuleBlock(node) {
    analyzeImports(node.body, current);
  },
  MethodDefinition(node) {
    for (const decorator of node.decorators) skipped.add(decorator);
    if (node.kind !== 'constructor') skipped.add(node.value);
  },
  Decorator: enterSkippable,
  'Decorator:exit': exitSkippable,
  FunctionExpression: enterSkippable,
  'FunctionExpression:exit': exitSkippable,
  TSEmptyBodyFunctionExpression: enterSkippable,
  'TSEmptyBodyFunctionExpression:exit': exitSkippable,
});

/** `lazy(…)` or `React.lazy(…)`. */
function isLazyCall({ callee }: any): boolean {
  return (
    nameOf(callee) === 'lazy' ||
    (nameOf(callee.object) === 'React' && memberPropertyName(callee) === 'lazy')
  );
}
