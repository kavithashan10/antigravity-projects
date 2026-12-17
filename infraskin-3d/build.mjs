// Builds the single-file self-contained showcase: bundles src/main.js, fonts, and assets into index.html.
// Usage: npm install, then npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const src = new URL('./src/', import.meta.url);
const nm = new URL('./node_modules/@fontsource/', import.meta.url);

const b64Font = (relPath) =>
  `data:font/woff2;base64,${readFileSync(new URL(relPath, nm)).toString('base64')}`;

const b64Webp = (relPath) =>
  `data:image/webp;base64,${readFileSync(new URL(relPath, src)).toString('base64')}`;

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

const replacements = {
  __FONT_DISPLAY_500__: b64Font('space-grotesk/files/space-grotesk-latin-500-normal.woff2'),
  __FONT_DISPLAY_700__: b64Font('space-grotesk/files/space-grotesk-latin-700-normal.woff2'),
  __FONT_BODY_400__: b64Font('plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2'),
  __FONT_BODY_600__: b64Font('plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2'),
  __FONT_BODY_700__: b64Font('plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2'),
  __FONT_MONO_400__: b64Font('jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  __FONT_MONO_600__: b64Font('jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2'),
  __ASSET_HERO_DEVICE__: b64Webp('assets/hero-device.webp'),
  __ASSET_DISTRICT_MAP__: b64Webp('assets/district-map.webp'),
  __JS__: bundledJs,
};

let html = readFileSync(new URL('page.html', src), 'utf8');
for (const [token, value] of Object.entries(replacements)) {
  html = html.replaceAll(token, () => value);
}

writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html ${(html.length / 1024).toFixed(1)} KB`);
