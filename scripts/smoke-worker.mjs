import assert from 'node:assert/strict';import worker from '../dist/server/index.js';
const page=await worker.fetch(new Request('https://preview.example/'),{});assert.equal(page.status,200);const html=await page.text();assert.ok(html.includes('서울 건강지도'));
const srcs=[...html.matchAll(/(?:src|href)="(\/_next\/[^"?]+)(?:\?[^" ]*)?"/g)].map(x=>x[1]);
for(const path of new Set(srcs)){const r=await worker.fetch(new Request('https://preview.example'+path),{});assert.equal(r.status,200,path);assert.ok((await r.arrayBuffer()).byteLength>0,path)}
const data=await worker.fetch(new Request('https://preview.example/api/snapshot'),{});assert.equal(data.status,200);assert.equal((await data.json()).facilities.length,893);
const noKey=await worker.fetch(new Request('https://preview.example/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({origin:{lat:37.5665,lng:126.978},sports:[]})}),{});assert.equal(noKey.status,200);const result=await noKey.json();assert.equal(result.stale,true);assert.ok(result.results.filter(r=>r.facility.point).length>700);assert.ok(result.results.every(r=>!r.facility.synthetic));
console.log(`Production Worker smoke passed: HTML, ${new Set(srcs).size} assets, 893 facilities, official snapshot fallback without keys.`);
