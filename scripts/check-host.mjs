import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preview } from 'vite';
// Always run the offline path. Do not spend credentials supplied in the calling shell.
for (const key of ['GEMINI_API_KEY','GROQ_API_KEY','CUSTOMER_AI_PROVIDER']) process.env[key] = '';
const server = await preview({ preview:{ host:'127.0.0.1', port:0, open:false }, logLevel:'error' });
try {
  const address = server.httpServer.address();
  const origin = 'http://127.0.0.1:'+address.port;
  for (const path of ['/', '/play?v=1&seed=20261222']) {
    const r = await fetch(origin+path);
    assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /html/);
    assert.match(await r.text(), /<div id="root"><\/div>/);
  }
  const get = await fetch(origin+'/api/customer');
  assert.equal(get.status,200); assert.match(get.headers.get('content-type'),/json/);
  const info = await get.json(); assert.equal(info.live,false); assert.notEqual(info.configured,true);
  const bad = await fetch(origin+'/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});
  assert.equal(bad.status,400);
  const big = await fetch(origin+'/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(8193)});
  assert.equal(big.status,413);
  const wrong = await fetch(origin+'/api/customer',{method:'POST',body:'nope'});
  assert.equal(wrong.status,415);
  const route = JSON.parse(await readFile('vercel.json','utf8'));
  assert.deepEqual(route.rewrites,[{source:'/play',destination:'/index.html'}]);
  console.log('PASS: playable root + deep link, same-origin API health, invalid JSON, size cap, content type and isolated API routing. No live credentials or provider traffic.');
} finally {
  await server.close();
}
