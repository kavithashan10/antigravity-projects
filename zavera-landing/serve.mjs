// Local preview: node serve.mjs, then open http://localhost:4321
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
createServer((_, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(readFileSync(new URL('./index.html', import.meta.url)));
}).listen(4321, '127.0.0.1');
