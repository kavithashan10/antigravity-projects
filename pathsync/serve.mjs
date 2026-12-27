// Local preview at http://127.0.0.1:4326
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

createServer((_, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(readFileSync(new URL('./index.html', import.meta.url)));
}).listen(4326, '127.0.0.1', () => console.log('PathSync at http://127.0.0.1:4326'));
