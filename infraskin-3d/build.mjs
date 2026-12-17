// Builds the single-file page: bundles src/main.js with three.js and inlines into src/page.html.
// Usage: npm install, then npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const src = new URL('./src/', import.meta.url);
const entryPoint = new URL('main.js', src).pathname
  .replace(/^\/(\w:)/, '$1')
  .replaceAll('%20', ' ');

const { outputFiles } = await build({
  entryPoints: [entryPoint],
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
  target: 'es2022',
  legalComments: 'inline',
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
});

const bundledJs = outputFiles[0].text.replaceAll('</script', '<\\/script');
const template = readFileSync(new URL('page.html', src), 'utf8');
const html = template.replace('__JS__', () => bundledJs);

writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html ${(html.length / 1024).toFixed(1)} KB`);
