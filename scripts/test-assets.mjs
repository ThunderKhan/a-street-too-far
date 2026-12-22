import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('all four credited graphics ship as decodable-format originals or derivatives', async () => {
  const images=['assets/title-street.png','assets/title-street.webp','assets/dispatch-riders.webp','art/mohalla-panels.webp'];
  for (const path of images) {
    const b=await readFile(new URL('../public/'+path,import.meta.url));
    assert.ok(b.length>1024,path+' is not an empty graphic');
    if (path.endsWith('.webp')) {
      assert.equal(b.toString('ascii',0,4),'RIFF',path);
      assert.equal(b.toString('ascii',8,12),'WEBP',path);
      assert.equal(b.readUInt32LE(4)+8,b.length,path);
    } else {
      assert.equal(b.subarray(1,4).toString(),'PNG'); assert.ok(b.readUInt32BE(16)>=1000);
    }
  }
});
