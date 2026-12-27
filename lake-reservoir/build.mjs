// Builds one self-contained index.html: code, fonts, textures and the Blender model are all inlined.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const b64 = (p) => readFileSync(new URL(p, import.meta.url)).toString('base64');
const path = (p) => decodeURIComponent(new URL(p, import.meta.url).pathname).replace(/^\/(\w:)/, '$1');
const { outputFiles } = await build({
  entryPoints: [path('./src/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false,
  loader: { '.glb': 'binary', '.webp': 'dataurl' },
});
const font = (fam, file, w) => `@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(`./node_modules/@fontsource/${file}/files/${file}-latin-${w}-normal.woff2`)}) format('woff2')}`;
const css = [font('Funnel Display', 'funnel-display', 500), font('Funnel Display', 'funnel-display', 600), font('Funnel Sans', 'funnel-sans', 400), font('Funnel Sans', 'funnel-sans', 500)].join('\n') + readFileSync(new URL('./src/ui/style.css', import.meta.url), 'utf8');
const markup = readFileSync(new URL('./src/ui/markup.html', import.meta.url), 'utf8');
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lake Reservoir</title><meta name="description" content="A 500 foot deep reservoir inside an existing lake, shown as a scroll-driven 3D model."><meta name="theme-color" content="#D5E1E3">
<style>${css}</style></head><body><canvas id="gl"></canvas>
${markup}
<script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`;
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('index.html', (html.length / 1048576).toFixed(1), 'MB');
