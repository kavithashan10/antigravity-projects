// Builds the single-file page: bundles src/main.js with three.js and inlines the fonts.
// Usage: npm install, then npm run build
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync } from 'node:fs';
const src = new URL('./src/', import.meta.url);
const b64 = (f) => `data:font/woff2;base64,${read(new URL(f, src)).toString('base64')}`;
const { outputFiles } = await build({
  entryPoints: [new URL('main.js', src).pathname.replace(/^\/(\w:)/, '$1').replaceAll('%20', ' ')],
  bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', legalComments: 'inline',
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
});
const { BODY } = await import(new URL('logo.js', src));
const parts = { __FONT__: b64('font-latin.woff2'), __FONT_EXT__: b64('font-latin-ext.woff2'), __BODY__: BODY, __JS__: outputFiles[0].text.replaceAll('</script', '<\\/script') };
const html = read(new URL('page.html', src), 'utf8').replace(/__(FONT_EXT|FONT|BODY|JS)__/g, (k) => parts[k]);
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
