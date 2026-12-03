import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

export function loadServer(name, mocks = {}, base = new URL('../server/', import.meta.url)) {
  const url = new URL(name + '.ts', base);
  const source = readFileSync(url, 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const require = createRequire(url);
  const resolve = id => mocks[id] ?? (id.startsWith('.') ? loadServer(id, mocks, url) : require(id));
  new Function('require', 'module', 'exports', js)(resolve, module, module.exports);
  return module.exports;
}
