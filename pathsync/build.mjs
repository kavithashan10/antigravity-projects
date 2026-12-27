// Builds one self-contained index.html that works offline.   Usage: npm install && npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const font = (p) => 'data:font/woff2;base64,' + readFileSync(at('node_modules/@fontsource-variable/' + p)).toString('base64');
const opt = { bundle: true, minify: true, write: false, target: 'es2022', legalComments: 'none' };
const worker = (await build({ ...opt, entryPoints: [at('src/worker.js')], format: 'iife' })).outputFiles[0].text;
const inlineWorker = { name: 'worker', setup(b) { b.onResolve({ filter: /^virtual:worker$/ }, () => ({ path: 'w', namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: worker, loader: 'text' })); } };
const js = (await build({ ...opt, entryPoints: [at('src/main.js')], format: 'esm', plugins: [inlineWorker] })).outputFiles[0].text.replaceAll('</script', '<\\/script');
let html = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries({ __SERIF__: font('source-serif-4/files/source-serif-4-latin-wght-normal.woff2'), __SANS__: font('source-sans-3/files/source-sans-3-latin-wght-normal.woff2'), __JS__: js })) html = html.replace(k, () => v);
writeFileSync(at('index.html'), html);
console.log(`Built index.html (${(html.length / 1048576).toFixed(2)} MB)`);
