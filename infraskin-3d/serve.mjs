// Local preview: node serve.mjs, then open http://127.0.0.1:4322
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const port = 4322;
const host = '127.0.0.1';

createServer((_, res) => {
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(readFileSync(new URL('./index.html', import.meta.url)));
}).listen(port, host, () => {
  console.log(`InfraSkin 3D preview running at http://${host}:${port}`);
});
