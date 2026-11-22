import {parseAirQuality,parseUv,districtFor} from '../lib/environment';
import {isWeatherScenario,scenarioWeather} from '../lib/weather-scenarios';
import {addresses,AddressError,resetAddressState} from './address';
import seoulConfig from '../config/seoul-api.json';
import {normalizeOfficial,officialSnapshot,snapshotTime} from '../lib/official';
import {snapshot,joinIndoor,normalizeId,sportsFor} from '../lib/data';
import {inSeoul,toGrid,facilityInSeoul} from '../lib/geo';
import {evaluate,rank,validPoint} from '../lib/engine';
import {parseWeather,cycles} from '../lib/weather';
import rules from '../config/rules.json';
import type {Facility,Point,Weather,EnvironmentReading} from '../lib/model';
type Bucket={get(key:string):Promise<{text():Promise<string>}|null>;put(key:string,value:string):Promise<unknown>};
export type Env={PHOTON_URL?:string;OSM_TILE_URL?:string;KMA_AUTH_KEY?:string;SEOUL_API_KEY?:string;SEOUL_SERVICE_NAME?:string;SEOUL_FIELD_MAP?:string;SEOUL_SCHEMA_VERIFIED?:string;CSV_ID_SYSTEM_VERIFIED?:string;HEALTH_CACHE?:Bucket};
const memory=new Map<string,{value:unknown;at:number}>(),pending=new Map<string,Promise<unknown>>();
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function bounded<T>(promise:Promise<T>,ms=1500):Promise<T>{let timer:ReturnType<typeof setTimeout>;try{return await Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('캐시 응답 시간초과')),ms)})]);}finally{clearTimeout(timer!);}}
async function read<T>(key:string,env:Env):Promise<{value:T;at:number}|null>{if(memory.has(key))return memory.get(key) as {value:T;at:number};try{const obj=env.HEALTH_CACHE?await bounded(env.HEALTH_CACHE.get(key)):null;if(obj){const result=JSON.parse(await bounded(obj.text()));memory.set(key,result);return result;}}catch{/* Cache outages must not erase healthy in-memory data. */}return null;}
async function write(key:string,value:unknown,env:Env){const entry={value,at:Date.now()};if(env.HEALTH_CACHE){try{await bounded(env.HEALTH_CACHE.put(key,JSON.stringify(entry)));}catch{/* Cache is optional; keep successful API data. */}}if(memory.size>1500)memory.delete(memory.keys().next().value!);memory.set(key,entry);return entry;}
async function single<T>(key:string,fn:()=>Promise<T>):Promise<T>{if(pending.has(key))return pending.get(key) as Promise<T>;const p=fn().finally(()=>pending.delete(key));pending.set(key,p);return p;}
async function fetchJson(url:URL,headers?:HeadersInit,budget?:{remaining:number;deadline?:number}){for(let attempt=0;attempt<2;attempt++){try{if(budget&&((budget.deadline!==undefined&&Date.now()>=budget.deadline)||--budget.remaining<0))throw new Error('호출 예산 초과');const r=await fetch(url,{headers,signal:AbortSignal.timeout(Math.max(1,Math.min(rules.requestTimeoutMs,(budget?.deadline??Infinity)-Date.now())))});if(!r.ok)throw new Error('upstream');return await r.json();}catch{if(attempt)throw new Error('외부 API 연결 실패 또는 시간초과');}}throw new Error('외부 API 연결 실패');}
async function mapLimit<T,R>(values:T[],fn:(v:T)=>Promise<R>){const out:R[]=new Array(values.length);let i=0;await Promise.all(Array.from({length:Math.min(rules.maxConcurrency,values.length)},async()=>{while(i<values.length){const n=i++;out[n]=await fn(values[n]);}}));return out;}
type Sync={facilities:Facility[];report:ReturnType<typeof joinIndoor>['report'];syncedAt:string};
async function synchronize(env:Env):Promise<Sync>{
 if(!env.SEOUL_API_KEY)throw new Error('서울시 API 키가 설정되지 않았습니다. 공식 스냅샷을 별도로 확인할 수 있습니다.');
 const service=seoulConfig.service,all:Facility[]=[];let total=Infinity;
 for(let start=1;start<=total;start+=1000){
  const target=`http://openapi.seoul.go.kr:8088/${encodeURIComponent(env.SEOUL_API_KEY)}/json/${service}/${start}/${start+999}/`;
  // Official HTTPS sample proxy: verified with the public sample key. Full-key calls require deployment validation.
  const url=new URL('https://data.seoul.go.kr/dataList/getOpenApiSample.do');url.searchParams.set('url',target);
  const response=await fetchJson(url) as Record<string,{list_total_count:number;RESULT:{CODE:string};row:Array<Record<string,unknown>>}>;
  const data=response[service];if(!data||data.RESULT?.CODE!=='INFO-000'||!Array.isArray(data.row)||!data.row.length||!Number.isInteger(data.list_total_count)||data.list_total_count<1||data.list_total_count>30000)throw new Error('시설 응답 검증 실패 · 기존 정상본 유지');
  total=data.list_total_count;all.push(...data.row.map(row=>normalizeOfficial(row,new Date().toISOString())));
 }
 if(all.length!==total||new Set(all.map(f=>f.id)).size!==all.length)throw new Error('시설 페이지 합계 또는 중복 ID 검증 실패');
 const joined=joinIndoor(all,snapshot,true);
 const facilities=joined.facilities.filter(f=>f.address.startsWith('서울'));
 return {facilities,report:joined.report,syncedAt:new Date().toISOString()};
}
async function facilities(env:Env){if(!env.SEOUL_API_KEY)return {...officialSnapshot,facilities:officialSnapshot.facilities.filter(f=>f.address.startsWith('서울')),syncedAt:snapshotTime,stale:true,error:'서울시 API 키 미설정 · 공식 저장본으로 검색합니다. 현재 운영 여부는 확인 필요합니다.'};const cached=await read<Sync>('facilities/live/v7-locations',env);if(cached&&Date.now()-cached.at<rules.facilityTtlMs)return {...cached.value,stale:false,error:null};try{const value=await single('facility-sync',()=>synchronize(env));await write('facilities/live/v7-locations',value,env);return {...value,stale:false,error:null};}catch(e){if(cached)return {...cached.value,stale:true,error:(e as Error).message};throw e;}}
export async function gridWeather(nx:number,ny:number,env:Env,budget?:{remaining:number;deadline?:number}):Promise<Weather|null>{if(!env.KMA_AUTH_KEY||(budget?.deadline!==undefined&&Date.now()>=budget.deadline))return null;const requestedCycles=cycles(new Date()),latest=requestedCycles[0];const key=`weather/ten-minute-v3/${nx}/${ny}/${latest.date}/${latest.time}`,cached=await read<Weather>(key,env);if(cached&&Date.now()-cached.at<rules.weatherTtlMs)return cached.value;return single(key,async()=>{for(const cycle of requestedCycles){try{const url=new URL('https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0/getUltraSrtNcst');Object.entries({authKey:env.KMA_AUTH_KEY!,pageNo:'1',numOfRows:'100',dataType:'JSON',base_date:cycle.date,base_time:cycle.time,nx:String(nx),ny:String(ny)}).forEach(([k,v])=>url.searchParams.set(k,v));const value=parseWeather(await fetchJson(url,undefined,budget));await write(key,value,env);return value;}catch{/* Limited previous-cycle fallback; no generated weather. */}}return cached?{...cached.value,unavailable:true}:null;});}
export async function environmentData(env:Env):Promise<{air:Record<string,EnvironmentReading>;uv:EnvironmentReading|null}> {
 const air=single('environment-air',async()=>{
  const key='environment/pm10/v1',cached=await read<Record<string,EnvironmentReading>>(key,env);
  if(cached&&Date.now()-cached.at<rules.weatherTtlMs)return cached.value;
  if(!env.SEOUL_API_KEY)return {};
  try{
   const target='http://openapi.seoul.go.kr:8088/'+encodeURIComponent(env.SEOUL_API_KEY)+'/json/RealtimeCityAir/1/25/';
   const url=new URL('https://data.seoul.go.kr/dataList/getOpenApiSample.do');url.searchParams.set('url',target);
   const value=parseAirQuality(await fetchJson(url));
   if(!Object.keys(value).length)throw Error('미세먼지 자료 없음');
   await write(key,value,env);return value;
  }catch{return cached?.value??{};}
 });
 const ultraviolet=single('environment-uv',async()=>{
  const key='environment/uv/v1',cached=await read<EnvironmentReading>(key,env);
  if(cached&&Date.now()-cached.at<rules.weatherTtlMs)return cached.value;
  if(!env.KMA_AUTH_KEY)return null;
  try{
   const url=new URL('https://apihub.kma.go.kr/api/typ01/url/kma_sfctm_uv.php');
   Object.entries({stn:'108',help:'0',authKey:env.KMA_AUTH_KEY}).forEach(([k,v])=>url.searchParams.set(k,v));
   const response=await fetch(url,{signal:AbortSignal.timeout(rules.requestTimeoutMs)});
   if(!response.ok)throw Error('자외선 조회 실패');
   const value=parseUv(await response.text());
   if(!value)throw Error('자외선 자료 없음');
   await write(key,value,env);return value;
  }catch{return cached?.value??null;}
 });
 const [measurements,uv]=await Promise.all([air,ultraviolet]);
 return {air:measurements,uv};
}
const rate=new Map<string,{start:number;count:number}>();
export async function api(request:Request,env:Env):Promise<Response>{const url=new URL(request.url);if(!url.pathname.startsWith('/api/'))return json({error:'Not found'},404);try{if(url.pathname==='/api/config')return json({mapProvider:'OpenStreetMap',addressProvider:'Photon',tileUrl:env.OSM_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',weatherReady:!!env.KMA_AUTH_KEY,facilityReady:!!env.SEOUL_API_KEY,persistentCache:!!env.HEALTH_CACHE,formula:'KMA seasonal summer/winter',heatThreshold:rules.heatThreshold,coldThreshold:rules.coldThreshold,historicalCount:snapshot.length});if(url.pathname==='/api/snapshot')return json({facilities:officialSnapshot.facilities.filter(f=>f.address.startsWith('서울')),source:'공식 Sheet 저장본 · 실시간 아님',syncedAt:snapshotTime,report:officialSnapshot.report});if(request.method!=='POST')return json({error:'POST required'},405);const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return json({error:'다른 출처 요청은 허용되지 않습니다'},403);const identity=request.headers.get('oai-authenticated-user-id')||'local';const entry=rate.get(identity);if(!entry||Date.now()-entry.start>60000)rate.set(identity,{start:Date.now(),count:1});else if(++entry.count>20)return json({error:'요청이 많습니다. 잠시 후 다시 시도하세요.'},429);const body=await request.text();if(body.length>4096)return json({error:'요청 크기 초과'},413);const data=JSON.parse(body||'{}');if(url.pathname==='/api/address'){if(typeof data.query!=='string'||data.query.trim().length<2||data.query.length>150)return json({error:'주소를 2~150자로 입력하세요'},400);return json({results:await addresses(data.query.trim(),env)});}if(url.pathname==='/api/search'){
 if(!validPoint(data.origin)||!Array.isArray(data.sports)||data.sports.some((s:unknown)=>typeof s!=='string')||data.sports.length>20)return json({error:'위치와 종목 입력을 확인하세요'},400);
 if(data.weatherScenario!==undefined&&!isWeatherScenario(data.weatherScenario))return json({error:'시연 날씨 설정을 확인하세요'},400);
 const synced=await facilities(env);
 const candidates=synced.facilities.filter(f=>(!data.sports.length||f.sports.some(s=>data.sports.includes(s)))&&(!f.point||facilityInSeoul(f)));
 const now=new Date();
 if(isWeatherScenario(data.weatherScenario)){
  const weather=scenarioWeather(data.weatherScenario,now);
  return json({results:rank(candidates.map(f=>evaluate(f,data.origin,data.sports,now,weather))),syncedAt:synced.syncedAt,stale:synced.stale,error:synced.error,partial:false,checkedGrids:0,totalGrids:0,report:synced.report,originOutside:!inSeoul(data.origin),weatherScenario:data.weatherScenario,evaluatedAt:now.toISOString()});
 }
 const grids=[...new Map(candidates.filter(f=>f.point).map(f=>{const g=toGrid(f.point!);return [g.nx+'/'+g.ny,g] as const;})).entries()];
 const limited=grids.slice(0,rules.maxWeatherCallsPerSearch);
 const budget={remaining:rules.maxWeatherCallsPerSearch,deadline:Date.now()+20000};
 const [gridResults,environment]=await Promise.all([mapLimit(limited,async([key,g])=>[key,await gridWeather(g.nx,g.ny,env,budget)] as const),environmentData(env)]);
 const weather=new Map(gridResults);
 const evaluatedAt=new Date();
 const results=rank(candidates.map(f=>{const g=f.point?toGrid(f.point):null;const observed=g?weather.get(g.nx+'/'+g.ny):null;const combined:Weather={...(observed??{temperature:null,humidity:null,apparent:null,pty:null,rain:null,observedAt:evaluatedAt.toISOString(),receivedAt:evaluatedAt.toISOString(),synthetic:false,formula:'기상 관측자료 확인 필요'}),environment:{pm10:environment.air[districtFor(f)]??null,uv:environment.uv}};return evaluate(f,data.origin,data.sports,evaluatedAt,combined);}));
 return json({results,syncedAt:synced.syncedAt,stale:synced.stale,error:synced.error,partial:[...weather.values()].filter(w=>w&&!w.unavailable).length<grids.length,checkedGrids:[...weather.values()].filter(w=>w&&!w.unavailable).length,totalGrids:grids.length,report:synced.report,originOutside:!inSeoul(data.origin),evaluatedAt:evaluatedAt.toISOString()});
 }return json({error:'Not found'},404);}catch(e){const message=e instanceof Error?e.message:'요청 처리 실패';// Only controlled messages leave this layer; never serialize upstream bodies or URLs.
return json({error:/[가-힣]/.test(message)&&!message.includes('http')?message:'요청 처리 실패 · 외부 연결 또는 입력을 확인하세요'},e instanceof AddressError?e.status:503);}}

export function resetTestState(){memory.clear();pending.clear();rate.clear();resetAddressState();}

