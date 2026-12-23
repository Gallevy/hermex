import type { ParserState } from '../types';
import { lineOf } from '../utils/span';
import { nameOf } from '../utils/estree';

/** The fields of an `ImportDeclaration` read here. */
interface ImportDeclaration {
  source: { value: string };
  specifiers: Array<{ type: string }>;
  importKind?: string;
  start: number;
}

/** `import type { X }` marks the declaration, `import { type X }` the specifier. */
function typeOnlyFlag(
  node: ImportDeclaration,
  spec: { importKind?: string },
): { typeOnly?: true } {
  return node.importKind === 'type' || spec.importKind === 'type'
    ? { typeOnly: true }
    : {};
}

export function analyzeImportDeclaration(
  node: ImportDeclaration,
  state: ParserState,
): void {
  const source = node.source.value;

  for (const spec of node.specifiers) {
    switch (spec.type) {
      case 'ImportDefaultSpecifier':
        analyzeDefaultImport(spec, source, node, state);
        break;

      case 'ImportNamespaceSpecifier':
        analyzeNamespaceImport(spec, source, node, state);
        break;

      case 'ImportSpecifier':
        analyzeNamedImport(spec, source, node, state);
        break;
    }
  }
}

function analyzeDefaultImport(
  spec: any,
  source: string,
  node: ImportDeclaration,
  state: ParserState,
): void {
  const name = spec.local.name;

  state.usagePatterns.defaultImports.add({
    name,
    source,
    line: lineOf(node),
    ...typeOnlyFlag(node, spec),
  });

  state.componentNames.add(name);
}

function analyzeNamespaceImport(
  spec: any,
  source: string,
  node: ImportDeclaration,
  state: ParserState,
): void {
  const name = spec.local.name;

  state.usagePatterns.namespaceImports.add({
    name,
    source,
    line: lineOf(node),
    ...typeOnlyFlag(node, spec),
  });

  state.allIdentifiers.add(name);
}

function analyzeNamedImport(
  spec: any,
  source: string,
  node: ImportDeclaration,
  state: ParserState,
): void {
  const importedName = spec.imported ? nameOf(spec.imported) : spec.local.name;
  const localName = spec.local.name;

  state.usagePatterns.namedImports.add({
    name: importedName,
    source,
    line: lineOf(node),
    ...typeOnlyFlag(node, spec),
  });

  // Track aliases
  if (importedName !== localName) {
    state.usagePatterns.aliasedImports.set(localName, {
      imported: importedName,
      local: localName,
      source,
      line: lineOf(node),
    });
  }

  state.componentNames.add(localName);
}
