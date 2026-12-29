import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('manifest has installable raster icons and correct scope',()=>{
 const m=JSON.parse(read('manifest.webmanifest'));assert.equal(m.display,'standalone');assert.equal(m.scope,'./');
 for(const i of m.icons)assert.ok(existsSync(new URL('../'+i.src,import.meta.url)));
 for(const size of [192,512]){const b=readFileSync(new URL('../icons/icon-'+size+'.png',import.meta.url));assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size)}
});
test('service worker caches required shell assets, scopes cleanup and bypasses API requests',()=>{
 const s=read('sw.js');for(const p of [...s.matchAll(/"(\.\/[^"]*)"/g)].map(m=>m[1].split('?')[0]))assert.ok(existsSync(new URL('../'+p,import.meta.url)),p);
 assert.match(s,/startsWith\("spouse-speak-"\)/);assert.match(s,/e.request.method!=="GET"/);assert.match(s,/url.origin!==self.location.origin/);
});
