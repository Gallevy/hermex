import { parseSync, rawTransferSupported } from 'oxc-parser';
import fs from 'node:fs';
import path from 'node:path';
import type { UsageReport } from '../analyzer/types';
import { createState } from '../analyzer/core/state';
import { visitProgram } from '../analyzer/core/visitor';
import { collectImportUses } from '../analyzer/patterns/uses';
import { generateReport } from '../analyzer/core/report';

/** Parses with oxc-parser. The analyzers read its ESTree AST directly. */

type OxcLang = 'ts' | 'tsx' | 'jsx';

/**
 * JSX is on for every JavaScript file, because oxc doesn't enable it for `.js`
 * by default. It is off for `.ts`, `.mts` and `.cts`, as in TypeScript, where
 * `<T>value` is a type assertion.
 */
function oxcLangForFile(filePath: string): OxcLang {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.ts' || ext === '.mts' || ext === '.cts') return 'ts';
  if (ext === '.tsx') return 'tsx';
  // .jsx / .js / .mjs / .cjs
  return 'jsx';
}

// Raw transfer reads the AST straight out of Rust's memory instead of
// round-tripping it through JSON. Some platforms lack it; JSON is the fallback.
const rawTransfer = rawTransferSupported();

export function parseCode(code: string, filePath = 'file.tsx'): UsageReport {
  const state = createState();
  const result = parseSync(filePath, code, {
    lang: oxcLangForFile(filePath),
    sourceType: 'module',
    rawTransfer,
  });

  // oxc reports syntax errors instead of throwing. The pipeline tells an
  // unparseable file from a parsed one by the throw, so re-raise here (#165).
  const fatal = result.errors.filter((error) => error.severity === 'Error');
  if (fatal.length > 0) {
    // The codeframe shows the offending line and column, not just the message.
    throw new Error(
      fatal
        .map((error) => error.codeframe?.replace(/^\n/, '') ?? error.message)
        .join('\n'),
    );
  }

  visitProgram(result.program, state);
  return generateReport(state, filePath, collectImportUses(result.program));
}

export function parseFile(filePath: string): UsageReport | null {
  const code = fs.readFileSync(filePath, 'utf8');
  return parseCode(code, filePath);
}

export type { UsageReport } from '../analyzer/types';
