import {validPoint} from '../lib/engine';
import type {Point} from '../lib/model';
export type Address=Point&{label:string;precision:'address'|'place'|'area';source:string};
type Feature={geometry?:{type?:string;coordinates?:unknown[]};properties?:Record<string,unknown>};
export class AddressError extends Error{constructor(message:string,public status=503){super(message)}}
const cache=new Map<string,{at:number;results:Address[]}>(),pending=new Map<string,Promise<Address[]>>();
let lastRequest=0,busy=false;
// Short-lived memory only: user-entered addresses are never persisted in R2 or logs.
export function parseAddresses(data:unknown,query=''):Address[]{
 if(!data||typeof data!=='object'||!Array.isArray((data as {features:unknown}).features))throw new AddressError('주소 검색 응답을 확인할 수 없습니다. 잠시 후 다시 시도하세요.');
 const road=query.match(/([가-힣A-Za-z0-9·.]+(?:대로|로|길))\s+(\d+(?:-\d+)?)(?=\s|$|,)/);
 const seen=new Set<string>();return ((data as {features:Feature[]}).features).flatMap(f=>{
  const p=f.properties??{},c=f.geometry?.coordinates;if(f.geometry?.type!=='Point'||!Array.isArray(c)||typeof c[0]!=='number'||typeof c[1]!=='number')return [];
  const point={lat:c[1],lng:c[0]};if(!validPoint(point)||String(p.countrycode).toUpperCase()!=='KR')return [];
  const str=(k:string)=>typeof p[k]==='string'?String(p[k]):'';
  // Photon is a fuzzy place search: never offer a different building for an exact road address.
  if(road&&(str('street').replace(/\s/g,'')!==road[1]||str('housenumber')!==road[2]))return [];
  const address=[str('state'),str('city'),str('district'),str('street'),str('housenumber')].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' ');
  const name=str('name'),label=[address,name&&!address.includes(name)?name:''].filter(Boolean).join(' · ')||name;
  if(!label)return [];const key=`${label}/${point.lat}/${point.lng}`;if(seen.has(key))return [];seen.add(key);
  const precision:Address['precision']=str('street')&&str('housenumber')?'address':['city','district','locality','county','state','street','country'].includes(str('type'))?'area':'place';
  return [{...point,label,precision,source:'OpenStreetMap / Photon'}];
 }).slice(0,8);
}
export async function addresses(query:string,env:{PHOTON_URL?:string}={}):Promise<Address[]>{
 const endpoint=env.PHOTON_URL||'https://photon.komoot.io/api/';const url=new URL(endpoint);
 if(url.protocol!=='https:')throw new AddressError('주소 검색 서비스 설정을 확인하세요.');
 const normalized=query.normalize('NFKC').trim().replace(/\s+/g,' '),key=endpoint+'|'+normalized;
 const now=Date.now();for(const [k,v]of cache)if(now-v.at>300000)cache.delete(k);
 if(cache.has(key))return cache.get(key)!.results;if(pending.has(key))return pending.get(key)!;
 // One active request and at least 2 seconds between calls per runtime, for the owner-only demo.
 if(busy||now-lastRequest<2000)throw new AddressError('주소 검색 요청이 많습니다. 2초 후 다시 검색해 주세요.',429);
 busy=true;lastRequest=now;
 const task=(async()=>{try{
  url.searchParams.set('q',normalized);url.searchParams.set('limit','8');url.searchParams.set('lat','37.5665');url.searchParams.set('lon','126.978');
  const r=await fetch(url,{headers:{'User-Agent':'SeoulHealthMap/2.0 (+https://seoul-health-map-2026-hs.ihongseok81.chatgpt.site)','Accept':'application/json'},signal:AbortSignal.timeout(10000)});
  if(r.status===429)throw new AddressError('주소 검색 서비스의 무료 사용량이 일시 제한되었습니다. 잠시 후 다시 시도하세요.',429);
  if(!r.ok)throw new AddressError('주소 검색 서비스에 연결하지 못했습니다. 잠시 후 다시 시도하세요.');
  const results=parseAddresses(await r.json(),normalized);if(cache.size>=100)cache.delete(cache.keys().next().value!);cache.set(key,{at:Date.now(),results});return results;
 }catch(e){if(e instanceof AddressError)throw e;throw new AddressError('주소 검색 연결이 지연되거나 응답이 올바르지 않습니다. 다시 시도하세요.');}finally{busy=false;pending.delete(key)}})();pending.set(key,task);return task;
}
export function resetAddressState(){cache.clear();pending.clear();lastRequest=0;busy=false;}
