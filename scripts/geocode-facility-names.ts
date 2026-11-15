import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {officialSnapshot} from '../lib/official';
import {inSeoul,inDistrict} from '../lib/geo';
const compact=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'');
const output='data/geocoded-locations.json',saved=JSON.parse(fs.readFileSync(output,'utf8'));
const targets=officialSnapshot.facilities.filter(f=>f.address.startsWith('서울')&&!f.point);
let calls=0;
async function main(){for(const [i,f] of targets.entries()){
 const district=f.address.match(/([가-힣]+구)(?:\s|$)/)?.[1];if(!district)continue;
 const query=`서울특별시 ${district} ${f.name}`,file=`work/geocoding/${createHash('sha256').update(query).digest('hex')}.json`;
 let data;
 if(fs.existsSync(file))data=JSON.parse(fs.readFileSync(file,'utf8'));
 else {if(calls)await new Promise(r=>setTimeout(r,2100));const url=new URL('https://photon.komoot.io/api/');url.searchParams.set('q',query);url.searchParams.set('limit','8');const response=await fetch(url,{headers:{'User-Agent':'SeoulHealthMap/2.0 (+https://seoul-health-map-2026-hs.ihongseok81.chatgpt.site)'},signal:AbortSignal.timeout(15000)});calls++;if(!response.ok)throw new Error(`Photon HTTP ${response.status} · 중단`);data=await response.json();fs.writeFileSync(file,JSON.stringify(data));}
 const matches=(data.features??[]).filter((x:any)=>{const p=x.properties??{},c=x.geometry?.coordinates;return x.geometry?.type==='Point'&&Array.isArray(c)&&String(p.countrycode).toUpperCase()==='KR'&&compact(p.name??'')===compact(f.name)&&inDistrict({lat:c[1],lng:c[0]},district)&&!['street','city','district','state','country','county'].includes(p.type)&&inSeoul({lat:c[1],lng:c[0]});});
 if(matches.length){const c=matches[0].geometry.coordinates;if(matches.every((x:any)=>Math.hypot((x.geometry.coordinates[1]-c[1])*111000,(x.geometry.coordinates[0]-c[0])*88000)<100)){saved.rows=saved.rows.filter((x:any)=>x.id!==f.id);saved.rows.push({id:f.id,name:f.name,address:f.address,lat:c[1],lng:c[0],source:'OpenStreetMap / Photon · 시설명·자치구 일치',query,verifiedAt:new Date().toISOString()});fs.writeFileSync(output,JSON.stringify(saved,null,2)+'\n');}}
 if(i%10===0)console.log(JSON.stringify({processed:i+1,total:targets.length,matchedTotal:saved.rows.length,calls}));
 }console.log(JSON.stringify({processed:targets.length,matchedTotal:saved.rows.length,calls}));}
main().catch(e=>{console.error(e.message);process.exitCode=1});
