// Pattern result types
export interface ImportPattern {
  name: string;
  source: string;
  line?: number;
  /** Set for `import type { X }` and `import { type X }`; absent otherwise. */
  typeOnly?: true;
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
   * this list's length.
   */
  offsets: number[];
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
  lazyImports: Set<LazyImport>;
  dynamicImports: Set<LazyImport>;
  jsxUsage: Map<string, JSXUsage>;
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
    };
    advanced: {
      lazy: LazyImport[];
      dynamic: LazyImport[];
    };
  };
  components: string[];
  /** Every use of an imported name (#193). */
  uses: ImportUse[];
}

export interface ParseError {
  file: string;
  message: string;
}
