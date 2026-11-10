// Explicit, one-time refresh of public official locations. Never runs on a visitor search.
import {writeFile} from 'node:fs/promises';
const rows=[];let total=0,pages=1;
for(let page=1;page<=pages;page++){
 const url=new URL('https://sports.seoul.go.kr/main/facilities/facilities_list.json');url.searchParams.set('cp',String(page));
 const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Official location fetch failed');const d=await r.json();
 if(d.result!=='success'||!Array.isArray(d.paging?.result))throw Error('Official location schema changed');
 if(page===1){total=d.paging.rowTotal;pages=d.paging.totalPage;if(!Number.isInteger(total)||total<1||total>10000||pages>1000)throw Error('Invalid total');}
 if(d.paging.rowTotal!==total)throw Error('Official list changed during retrieval');rows.push(...d.paging.result);
 if(page<pages)await new Promise(r=>setTimeout(r,600));
}
if(rows.length!==total||new Set(rows.map(r=>r.ft_idx)).size!==total)throw Error('Count or IDs inconsistent');
const locations=rows.filter(r=>r.ft_addr?.startsWith('서울')).map(r=>({id:String(r.ft_idx),name:r.ft_title,address:r.ft_addr,lat:Number(r.lat),lng:Number(r.lng)})).filter(r=>Number.isFinite(r.lat)&&Number.isFinite(r.lng)&&r.lat>37.4&&r.lat<37.8&&r.lng>126.7&&r.lng<127.3);
await writeFile('data/facility-locations.json',JSON.stringify({source:'https://sports.seoul.go.kr/main/facilities/facilities.do',retrievedAt:new Date().toISOString(),total,rows:locations},null,2));
console.log(`Saved ${locations.length} official locations; changed names/addresses still require review before joining.`);
