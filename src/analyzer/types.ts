// Pattern result types
export interface ImportPattern {
  name: string;
  source: string;
  line?: number;
}

export interface AliasedImport {
  imported: string;
  local: string;
  source: string;
  line?: number;
}

/**
 * How an imported name is used: `render` is `<X />`; `call` is `x()`,
 * `new X()`, a tagged template or a decorator; `other` is everything else,
 * such as `extends X`, `fn(X)`, `X.Red` or loading a package by path.
 */
export type ImportUseKind = 'render' | 'call' | 'other';

export interface ImportUse {
  /** The import path as written, e.g. `lodash/get`. */
  source: string;
  kind: ImportUseKind;
  /** The rendered component, by its export name. Set only for `render`. */
  component?: string;
  /**
   * Where each use starts, as a 0-based UTF-16 offset. The number of uses is
   * this list's length.
   */
  offsets: number[];
}

export interface JSXUsage {
  component: string;
  /**
   * Where each render starts, as a 0-based UTF-16 offset. The render count is
   * this list's length. The fields below describe the first render.
   */
  offsets: number[];
  props: string[];
  propsAnalysis: PropsAnalysis;
  line?: number;
  context?: string;
}

export interface PropsAnalysis {
  namedProps: string[];
  hasSpread: boolean;
  hasComplexProps: boolean;
  hasEventHandlers: boolean;
  propDetails: PropDetail[];
}

export interface PropDetail {
  name: string;
  type: string;
  isEventHandler: boolean;
  isComplex: boolean;
  isSpread?: boolean;
  warning?: string;
}

export interface VariableAssignment {
  assignment: string;
  line?: number;
}

export interface ConditionalUsage {
  consequent: string;
  alternate: string;
  line?: number;
}

export interface ArrayMapping {
  components: string[];
  line?: number;
}

export interface ObjectMapping {
  key: string;
  component: string;
}

export interface HOCUsage {
  function: string;
  component: string;
  line?: number;
}

export interface LazyImport {
  source: string;
  line?: number;
}

// State management
export interface UsagePatterns {
  namedImports: Set<ImportPattern>;
  namespaceImports: Set<ImportPattern>;
  defaultImports: Set<ImportPattern>;
  aliasedImports: Map<string, AliasedImport>;
  variableAssignments: Map<string, VariableAssignment>;
  lazyImports: Set<LazyImport>;
  dynamicImports: Set<LazyImport>;
  conditionalUsage: Set<ConditionalUsage>;
  arrayMappings: Set<ArrayMapping>;
  objectMappings: Set<{ mappings: ObjectMapping[]; line?: number }>;
  hocUsage: Set<HOCUsage>;
  forwardedRefs: Set<{ line?: number }>;
  memoizedComponents: Set<{ component: string; line?: number }>;
  portalUsage: Set<{ line?: number }>;
  jsxUsage: Map<string, JSXUsage>;
  destructuredUsage: Set<{ property: string; source: string; line?: number }>;
  propsAnalysis: Map<string, PropsAnalysis>;
}

export interface ParserState {
  usagePatterns: UsagePatterns;
  componentNames: Set<string>;
  allIdentifiers: Set<string>;
}

// Visitor context
export interface VisitorContext {
  parent?: { type: string };
  inJSX?: boolean;
  inArray?: boolean;
  inObject?: boolean;
}

// Report types
export interface UsageReport {
  filePath: string;
  summary: {
    totalImports: number;
    totalComponents: number;
    totalUsagePatterns: number;
  };
  patterns: {
    imports: {
      default: ImportPattern[];
      named: ImportPattern[];
      namespace: ImportPattern[];
      aliased: AliasedImport[];
    };
    usage: {
      jsx: JSXUsage[];
      variables: Array<{ variable: string; assignment: string }>;
      destructuring: Array<{ property: string; source: string }>;
      conditional: ConditionalUsage[];
      arrays: ArrayMapping[];
      objects: Array<{ mappings: ObjectMapping[] }>;
    };
    advanced: {
      lazy: LazyImport[];
      dynamic: LazyImport[];
      hoc: HOCUsage[];
      memo: Array<{ component: string }>;
      forwardRef: Array<{ line?: number }>;
      portal: Array<{ line?: number }>;
    };
    props: Array<{ component: string; analysis: PropsAnalysis }>;
  };
  components: string[];
  /** Every use of an imported name (#193). */
  uses: ImportUse[];
}

export interface ParseError {
  file: string;
  message: string;
}
