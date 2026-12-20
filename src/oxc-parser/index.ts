import { parseSync, rawTransferSupported } from 'oxc-parser';
import fs from 'node:fs';
import path from 'node:path';
import type { UsageReport } from '../swc-parser/types';
import { createState } from '../swc-parser/core/state';
import { visitNode } from '../swc-parser/core/visitor';
import { generateReport } from '../swc-parser/core/report';
import { normalizeProgram } from './normalize';

/**
 * Parses with oxc-parser. Its ESTree AST is normalized to the SWC node shape
 * the analyzers read (./normalize.ts).
 */

type OxcLang = 'ts' | 'tsx' | 'jsx';

/**
 * Every non-`.ts`/`.tsx` file is parsed as JSX. oxc doesn't enable JSX for
 * `.js` by default, so it is set explicitly.
 */
function oxcLangForFile(filePath: string): OxcLang {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.ts') return 'ts';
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

  visitNode(normalizeProgram(result.program, code), state);
  return generateReport(state, filePath);
}

export function parseFile(filePath: string): UsageReport | null {
  const code = fs.readFileSync(filePath, 'utf8');
  return parseCode(code, filePath);
}

export type { UsageReport } from '../swc-parser/types';
