import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {officialSnapshot} from '../lib/official';
import {addressKey} from '../lib/address-key';
import {parseAddresses} from '../server/address';
import {inSeoul,inDistrict} from '../lib/geo';
const output='data/geocoded-locations.json',cache='work/geocoding';
fs.mkdirSync(cache,{recursive:true});
const saved=JSON.parse(fs.readFileSync(output,'utf8'));
const targets=officialSnapshot.facilities.filter(f=>f.address.startsWith('서울')&&!f.point);
const unresolved:unknown[]=[];let calls=0;
async function main(){for(const [i,f] of targets.entries()){
 const key=addressKey(f.address);
 if(!key){unresolved.push({id:f.id,name:f.name,address:f.address,reason:'도로명·건물번호 확인 필요'});continue;}
 const query='서울특별시 '+key.split('|').join(' '),file=`${cache}/${createHash('sha256').update(query).digest('hex')}.json`;
 let data;
 if(fs.existsSync(file))data=JSON.parse(fs.readFileSync(file,'utf8'));
 else {
  if(calls)await new Promise(r=>setTimeout(r,2100));
  const url=new URL('https://photon.komoot.io/api/');url.searchParams.set('q',query);url.searchParams.set('limit','8');
  const response=await fetch(url,{headers:{'User-Agent':'SeoulHealthMap/2.0 (+https://seoul-health-map-2026-hs.ihongseok81.chatgpt.site)'},signal:AbortSignal.timeout(15000)});
  calls++;if(response.status===429)throw new Error('Photon 사용량 제한 · 캐시를 보존하고 중단');if(!response.ok)throw new Error(`Photon HTTP ${response.status}`);
  data=await response.json();fs.writeFileSync(file,JSON.stringify(data));
 }
 const matches=parseAddresses(data,query).filter(p=>p.precision==='address'&&inSeoul(p)&&inDistrict(p,key.split('|')[0]));
 const first=matches[0];
 if(first&&matches.every(p=>Math.hypot((p.lat-first.lat)*111000,(p.lng-first.lng)*88000)<100)){
  saved.rows=saved.rows.filter((p:{id:string})=>p.id!==f.id);saved.rows.push({id:f.id,name:f.name,address:f.address,lat:first.lat,lng:first.lng,source:'OpenStreetMap / Photon',query,verifiedAt:new Date().toISOString()});
  fs.writeFileSync(output,JSON.stringify(saved,null,2)+'\n');
 }else unresolved.push({id:f.id,name:f.name,address:f.address,reason:'일치하는 건물 좌표 없음 또는 후보 충돌'});
 if(i%10===0)console.log(JSON.stringify({processed:i+1,total:targets.length,matched:saved.rows.length,calls}));
 }
 fs.writeFileSync('reports/geocoding-unresolved.json',JSON.stringify(unresolved,null,2)+'\n');
 console.log(JSON.stringify({total:targets.length,matched:saved.rows.length,unresolved:unresolved.length,calls}));}
main().catch(e=>{console.error(e.message);process.exitCode=1});
