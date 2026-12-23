import type { ImportUse, ImportUseKind } from '../types';
import { nameOf } from '../utils/estree';

/**
 * Finds every place an imported name is used. It looks for references to the
 * import rather than for known syntax, so a form nobody listed still counts
 * as `other` instead of being missed (#193).
 */

interface Binding {
  source: string;
  /**
   * The component name `<X />` reports: the export name for a named import,
   * the local one for a default import, `null` for a namespace, whose
   * component is the member (`<Ds.Button />` is `Button`).
   */
  exportName: string | null;
  local: string;
}

interface Scope {
  parent: Scope | null;
  /** Where `var` declarations land. */
  isFunction: boolean;
  /** Tracked names declared here, which hide the import of the same name. */
  declared?: Set<string>;
}

interface Reference {
  name: string;
  scope: Scope;
  kind: ImportUseKind;
  offset: number;
  /** `['Button']` for `<Ds.Button />`. */
  members: string[];
  /** The package loaded, for a `require('pkg')` call. */
  required?: string;
}

const REQUIRE = 'require';

/** What one file's walk gathers. */
interface Collector {
  /** Local name → the import it is bound to. */
  bindings: Map<string, Binding>;
  references: Reference[];
  uses: Map<string, ImportUse>;
}

export function collectImportUses(program: any): ImportUse[] {
  const c: Collector = {
    bindings: new Map(),
    references: [],
    uses: new Map(),
  };
  for (const statement of program.body) bindImports(c, statement);

  const root = createScope(null, true);
  for (const statement of program.body) visit(c, statement, root);

  // Resolved after the walk, because `var` and function declarations can
  // hide an import from code above them.
  for (const reference of c.references) resolve(c, reference);
  return Array.from(c.uses.values());
}

/** Type-only imports get no binding: a type is not a use. */
function bindImports(c: Collector, node: any): void {
  if (node.importKind === 'type') return;

  if (node.type === 'TSImportEqualsDeclaration') {
    const source = nameOf(node.moduleReference?.expression);
    if (typeof source === 'string') {
      bind(c, node.id.name, source, node.id.name);
    }
    return;
  }

  if (node.type !== 'ImportDeclaration') return;
  for (const spec of node.specifiers) {
    if (spec.importKind === 'type') continue;
    const local = spec.local.name;
    if (spec.type === 'ImportNamespaceSpecifier') {
      bind(c, local, node.source.value, null);
      continue;
    }
    const imported =
      spec.type === 'ImportSpecifier' ? nameOf(spec.imported) : 'default';
    bind(
      c,
      local,
      node.source.value,
      imported === 'default' ? local : imported,
    );
  }
}

function bind(
  c: Collector,
  local: string,
  source: string,
  exportName: string | null,
): void {
  c.bindings.set(local, { local, source, exportName });
}

function resolve(c: Collector, reference: Reference): void {
  // Stops short of module scope, which can't redeclare an import. A `require`
  // declared there comes from `createRequire` and still loads packages.
  for (let s = reference.scope; s.parent; s = s.parent) {
    if (s.declared?.has(reference.name)) return;
  }
  if (reference.required !== undefined) {
    add(c, reference.required, 'other', reference.offset);
    return;
  }

  const binding = c.bindings.get(reference.name);
  if (!binding) return;
  if (reference.kind !== 'render') {
    add(c, binding.source, reference.kind, reference.offset);
    return;
  }
  const path = [binding.exportName, ...reference.members].filter(Boolean);
  add(
    c,
    binding.source,
    'render',
    reference.offset,
    path.join('.') || binding.local,
  );
}

function add(
  c: Collector,
  source: string,
  kind: ImportUseKind,
  offset: number,
  component?: string,
): void {
  const key = `${kind}\0${source}\0${component ?? ''}`;
  const existing = c.uses.get(key);
  if (existing) existing.offsets.push(offset);
  else {
    c.uses.set(key, {
      source,
      kind,
      ...(component === undefined ? {} : { component }),
      offsets: [offset],
    });
  }
}

function refer(
  c: Collector,
  name: string,
  scope: Scope,
  kind: ImportUseKind,
  offset: number,
  members: string[] = [],
): void {
  if (c.bindings.has(name)) {
    c.references.push({ name, scope, kind, offset, members });
  }
}

function declare(c: Collector, name: string, scope: Scope): void {
  if (c.bindings.has(name) || name === REQUIRE) {
    (scope.declared ??= new Set()).add(name);
  }
}

/** `kind` is what an import counts as if `node` turns out to be one. */
function visit(
  c: Collector,
  node: any,
  scope: Scope,
  kind: ImportUseKind = 'other',
): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) visit(c, item, scope);
    return;
  }
  switch (node.type) {
    // Literals have no children to walk; they are the most common nodes.
    case 'Literal':
    case 'JSXText':
    case 'TemplateElement':
      return;

    // `(x as any)()` is still a call of `x`.
    case 'ChainExpression':
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
    case 'TSInstantiationExpression':
      visit(c, node.expression, scope, kind);
      return;

    case 'Identifier':
      refer(c, node.name, scope, kind, node.start);
      return;

    case 'MemberExpression':
      visit(c, node.object, scope, kind);
      if (node.computed) visit(c, node.property, scope);
      return;

    case 'CallExpression':
      visitRequire(c, node, scope);
      visit(c, node.callee, scope, 'call');
      visit(c, node.arguments, scope);
      return;

    case 'NewExpression':
      visit(c, node.callee, scope, 'call');
      visit(c, node.arguments, scope);
      return;

    case 'TaggedTemplateExpression':
      visit(c, node.tag, scope, 'call');
      visit(c, node.quasi, scope);
      return;

    case 'Decorator':
      visit(c, node.expression, scope, 'call');
      return;

    case 'JSXOpeningElement':
      visitElementName(c, node, scope);
      visit(c, node.attributes, scope);
      return;

    case 'JSXAttribute':
      visit(c, node.value, scope);
      return;

    case 'ImportExpression': {
      const source = nameOf(node.source);
      if (typeof source === 'string' && node.source.type === 'Literal') {
        add(c, source, 'other', node.start);
      } else visit(c, node.source, scope);
      visit(c, node.options, scope);
      return;
    }

    case 'ExportNamedDeclaration':
      visitNamedExport(c, node, scope);
      return;

    case 'ExportAllDeclaration':
      if (node.exportKind !== 'type')
        add(c, node.source.value, 'other', node.start);
      return;

    case 'FunctionDeclaration':
      if (node.id) declare(c, node.id.name, scope);
      visitFunction(c, node, scope);
      return;

    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      visitFunction(c, node, scope);
      return;

    case 'ClassDeclaration':
    case 'ClassExpression':
      visitClass(c, node, scope);
      return;

    case 'VariableDeclaration':
      visitVariables(c, node, scope);
      return;

    case 'BlockStatement':
    case 'ForStatement':
    case 'ForInStatement':
    case 'ForOfStatement':
    case 'SwitchStatement':
      visitChildren(c, node, createScope(scope, false));
      return;

    case 'StaticBlock':
      visitChildren(c, node, createScope(scope, true));
      return;

    case 'CatchClause': {
      const inner = createScope(scope, false);
      declarePattern(c, node.param, inner, inner);
      visit(c, node.body, inner);
      return;
    }

    case 'Property':
    case 'MethodDefinition':
    case 'PropertyDefinition':
    case 'AccessorProperty':
      visit(c, node.decorators, scope);
      if (node.computed) visit(c, node.key, scope);
      visit(c, node.value, scope);
      return;

    case 'TSImportEqualsDeclaration':
      visitImportAlias(c, node, scope);
      return;

    case 'TSExportAssignment':
      visit(c, node.expression, scope);
      return;

    case 'TSEnumDeclaration':
      if (node.declare) return;
      declare(c, node.id.name, scope);
      for (const member of node.body?.members ?? node.members ?? []) {
        visit(c, member.initializer, scope);
      }
      return;

    case 'TSModuleDeclaration':
      if (!node.declare && node.body) {
        visitChildren(c, node.body, createScope(scope, true));
      }
      return;

    // Names that refer to nothing in scope.
    case 'ImportDeclaration':
    case 'JSXClosingElement':
    case 'MetaProperty':
    case 'BreakStatement':
    case 'ContinueStatement':
      return;

    case 'LabeledStatement':
      visit(c, node.body, scope);
      return;

    default:
      // Every runtime `TS*` node is handled above; the rest are types.
      if (node.type?.startsWith('TS')) return;
      visitChildren(c, node, scope);
  }
}

function visitChildren(c: Collector, node: any, scope: Scope): void {
  for (const key in node) {
    const value = node[key];
    if (value && typeof value === 'object') visit(c, value, scope);
  }
}

function visitRequire(c: Collector, node: any, scope: Scope): void {
  const [argument] = node.arguments;
  if (
    node.callee.type === 'Identifier' &&
    node.callee.name === REQUIRE &&
    argument?.type === 'Literal' &&
    typeof argument.value === 'string'
  ) {
    c.references.push({
      name: REQUIRE,
      scope,
      kind: 'other',
      offset: node.start,
      members: [],
      required: argument.value,
    });
  }
}

function visitElementName(c: Collector, element: any, scope: Scope): void {
  const members: string[] = [];
  let root = element.name;
  while (root.type === 'JSXMemberExpression') {
    members.unshift(root.property.name);
    root = root.object;
  }
  if (root.type !== 'JSXIdentifier') return;
  // `<button>` is the HTML element, even with an import named `button`.
  if (members.length === 0 && /^[a-z]|-/.test(root.name)) return;
  refer(c, root.name, scope, 'render', element.start, members);
}

function visitNamedExport(c: Collector, node: any, scope: Scope): void {
  if (node.exportKind === 'type' && !node.declaration) return;
  const specifiers = node.specifiers.filter(
    (spec: any) => spec.exportKind !== 'type',
  );
  if (node.source) {
    const isTypeOnly = node.specifiers.length > 0 && specifiers.length === 0;
    if (!isTypeOnly) add(c, node.source.value, 'other', node.start);
    return;
  }
  for (const spec of specifiers) visit(c, spec.local, scope);
  visit(c, node.declaration, scope);
}

/** `import Item = Ds.Menu.Item` uses `Ds`. */
function visitImportAlias(c: Collector, node: any, scope: Scope): void {
  if (node.importKind === 'type') return;
  let root = node.moduleReference;
  while (root?.type === 'TSQualifiedName') root = root.left;
  visit(c, root, scope);
}

function visitFunction(c: Collector, node: any, scope: Scope): void {
  const inner = createScope(scope, true);
  if (node.type === 'FunctionExpression' && node.id) {
    declare(c, node.id.name, inner);
  }
  for (const param of node.params) declarePattern(c, param, inner, inner);
  visit(c, node.body, inner);
}

function visitClass(c: Collector, node: any, scope: Scope): void {
  if (node.declare) return;
  visit(c, node.decorators, scope);
  const inner = createScope(scope, false);
  if (node.id) {
    declare(c, node.id.name, node.type === 'ClassDeclaration' ? scope : inner);
  }
  visit(c, node.superClass, inner);
  visit(c, node.body, inner);
}

function visitVariables(c: Collector, node: any, scope: Scope): void {
  if (node.declare) return;
  let target = scope;
  if (node.kind === 'var') {
    while (!target.isFunction && target.parent) target = target.parent;
  }
  for (const declarator of node.declarations) {
    declarePattern(c, declarator.id, target, scope);
    visit(c, declarator.init, scope);
  }
}

/** Declares a pattern's names in `target`; its defaults are read in `scope`. */
function declarePattern(
  c: Collector,
  node: any,
  target: Scope,
  scope: Scope,
): void {
  if (!node) return;
  visit(c, node.decorators, scope);
  switch (node.type) {
    case 'Identifier':
      declare(c, node.name, target);
      return;
    case 'ObjectPattern':
      for (const prop of node.properties) {
        if (prop.type === 'RestElement') {
          declarePattern(c, prop, target, scope);
          continue;
        }
        if (prop.computed) visit(c, prop.key, scope);
        declarePattern(c, prop.value, target, scope);
      }
      return;
    case 'ArrayPattern':
      for (const element of node.elements) {
        declarePattern(c, element, target, scope);
      }
      return;
    case 'AssignmentPattern':
      declarePattern(c, node.left, target, scope);
      visit(c, node.right, scope);
      return;
    case 'RestElement':
      declarePattern(c, node.argument, target, scope);
      return;
    case 'TSParameterProperty':
      declarePattern(c, node.parameter, target, scope);
      return;
  }
}
function createScope(parent: Scope | null, isFunction: boolean): Scope {
  return { parent, isFunction };
}
