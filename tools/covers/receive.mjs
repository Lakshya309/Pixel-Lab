// Saves baked covers. Run `node tools/covers/receive.mjs`, open the editor in dev mode, then in the console:
//   (await import('/tools/covers/bake.js')).bake()
import { createServer } from 'node:http';
import { writeFile } from 'node:fs/promises';
const out = new URL('../../public/covers/', import.meta.url);
createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5173');
  res.setHeader('Access-Control-Allow-Headers', '*');
  const id = req.url.slice(1);
  if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(id)) return res.end();
  const parts = [];
  req.on('data', (d) => parts.push(d)).on('end', async () => { await writeFile(new URL(id + '.webp', out), Buffer.concat(parts)); res.end('ok'); });
}).listen(5199, '127.0.0.1', () => console.log('waiting for covers on 5199'));
