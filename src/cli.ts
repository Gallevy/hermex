#!/usr/bin/env node
import { enableCompileCache } from 'node:module';

// Lets Node reuse the compiled code of an earlier run. It only covers modules
// loaded after this call, which is why the CLI itself is a separate import.
enableCompileCache();
await import('./main');
