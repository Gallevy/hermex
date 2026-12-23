import type { ParserState, VisitorContext } from '../types';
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

/**
 * Main AST visitor that routes nodes to appropriate pattern analyzers
 */
export function visitNode(
  node: any,
  state: ParserState,
  context: VisitorContext = {},
): void {
  if (!node) return;

  switch (node.type) {
    case 'Program':
      // Process imports first (they populate componentNames)
      if (node.body) {
        for (const item of node.body) {
          if (item.type === 'ImportDeclaration') {
            visitNode(item, state, context);
          }
        }
        // Then process everything else
        for (const item of node.body) {
          if (item.type !== 'ImportDeclaration') {
            visitNode(item, state, { ...context, parent: node });
          }
        }
      }
      break;

    case 'ImportDeclaration':
      analyzeImportDeclaration(node, state);
      break;

    case 'CallExpression':
      analyzeCallExpression(node, state, context);
      break;

    case 'ImportExpression':
      analyzeDynamicImport(node, state);
      visitChildren(node, state, context);
      break;

    // Class method bodies and decorators are not analyzed, which is how the
    // analyzers have always behaved. Analyzing them is a separate change.
    case 'MethodDefinition':
      visitMethodDefinition(node, state, context);
      break;

    case 'VariableDeclaration':
      analyzeVariableDeclaration(node, state);
      visitChildren(node, state, context);
      break;

    case 'JSXElement':
    case 'JSXFragment':
      analyzeJSXElement(node, state);
      visitChildren(node, state, context);
      break;

    case 'JSXOpeningElement':
      // Analyzed with its JSXElement above, so a render counts once.
      visitChildren(node, state, { ...context, parent: node });
      break;

    case 'MemberExpression':
      analyzeMemberExpression(node, state);
      visitChildren(node, state, context);
      break;

    case 'FunctionDeclaration':
    case 'ClassDeclaration':
    case 'ExpressionStatement':
    case 'ReturnStatement':
    case 'VariableDeclarator':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
      visitChildren(node, state, { ...context, parent: node });
      break;

    default:
      visitChildren(node, state, context);
      break;
  }
}

/**
 * Analyzes call expressions for lazy imports
 */
function analyzeCallExpression(
  node: any,
  state: ParserState,
  context: VisitorContext,
): void {
  const callee = node.callee;
  const calleeName = nameOf(callee);
  const objectName = nameOf(callee?.object);
  const propertyName = memberPropertyName(callee);

  // Analyze lazy imports
  if (
    calleeName === 'lazy' ||
    (objectName === 'React' && propertyName === 'lazy')
  ) {
    analyzeLazyImport(node, state);
  }

  visitChildren(node, state, context);
}

/** Visits a method's key, and a constructor's params and body too. */
function visitMethodDefinition(
  node: any,
  state: ParserState,
  context: VisitorContext,
): void {
  const childContext = { ...context, parent: node };
  visitNode(node.key, state, childContext);
  if (node.kind !== 'constructor') return;
  for (const param of node.value?.params ?? []) {
    if (param && typeof param === 'object') {
      visitNode(param, state, childContext);
    }
  }
  visitNode(node.value?.body, state, childContext);
}

/**
 * Visits all children of a node
 */
function visitChildren(
  node: any,
  state: ParserState,
  context: VisitorContext,
): void {
  // No null guard: both call sites (`visitNode` and `analyzeCallExpression`)
  // sit behind `visitNode`'s own `if (!node) return`.
  for (const key in node) {
    const value = node[key];

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object') {
          visitNode(item, state, { ...context, parent: node });
        }
      }
    } else if (value && typeof value === 'object' && value.type) {
      visitNode(value, state, { ...context, parent: node });
    }
  }
}
