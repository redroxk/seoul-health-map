import {officialSnapshot} from '../lib/official';
import {operating} from '../lib/engine';
import {scenarioWeather} from '../lib/weather-scenarios';
import test from 'node:test';import assert from 'node:assert/strict';
import {api,gridWeather,resetTestState,type Env} from '../server/api';
import sample from '../data/evidence/seoul-sample.json';
const request=(path:string,body:unknown={})=>new Request(`http://localhost/api/${path}`,{method:'POST',headers:{'Content-Type':'application/json','origin':'http://localhost'},body:JSON.stringify(body)});
const searchBody={origin:{lat:37.5665,lng:126.978},sports:[]};
test('API 키 미설정은 공식 저장본; 자동 가상 전환 없음; 공개 config는 비밀키 비노출',async()=>{resetTestState();const response=await api(request('search',searchBody),{});assert.equal(response.status,200);const d=await response.json();assert.match(d.error,/공식 저장본/);assert.ok(d.results.length>800);assert.ok(d.results.every((r:{facility:{synthetic?:boolean}})=>!r.facility.synthetic));assert.equal(d.stale,true);const cfg=await api(new Request('http://localhost/api/config'),{SEOUL_API_KEY:'SECRET_TEST',KMA_AUTH_KEY:'SECRET_WEATHER'});assert.ok(!(await cfg.text()).includes('SECRET'));const snap=await api(new Request('http://localhost/api/snapshot'),{});const sd=await snap.json();assert.ok(sd.facilities.length>800);assert.ok(sd.facilities.every((f:{synthetic?:boolean})=>!f.synthetic))});
test('주소 실패·복수·서울 밖 좌표 및 다른 출처 거부',async()=>{resetTestState();const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({features:[{geometry:{type:'Point',coordinates:[126.978,37.5665]},properties:{name:'서울특별시 중구',countrycode:'KR',type:'district'}},{geometry:{type:'Point',coordinates:[129.07,35.17]},properties:{name:'부산광역시',countrycode:'KR',type:'city'}}]});try{const r=await api(request('address',{query:'중구'}),{});const d=await r.json();assert.equal(d.results.length,2);assert.equal(d.results[1].lat,35.17);assert.equal((await api(request('address',{query:'a'}),{})).status,400);const other=new Request('http://localhost/api/search',{method:'POST',headers:{origin:'https://other.example'},body:JSON.stringify(searchBody)});assert.equal((await api(other,{})).status,403)}finally{globalThis.fetch=old}});
test('정상 시설 캐시 후 실패시 마지막 정상본 유지; 원문 유지·신규시설 unknown',async()=>{resetTestState();let saved:string|null=null;const env:Env={SEOUL_API_KEY:'TEST',HEALTH_CACHE:{get:async()=>saved?{text:async()=>saved!}:null,put:async(_key,value)=>{saved=value}}};const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({facilities:{...sample.facilities,list_total_count:5}});try{const ok=await api(request('search',searchBody),env);assert.equal(ok.status,200);const d=await ok.json();assert.equal(d.results.length,5);assert.ok(d.results.every((r:{status:string})=>['unknown','closed','recommended'].includes(r.status)));assert.ok(d.results[0].facility.hoursRaw.includes('평일:'));assert.ok(saved);const stored=JSON.parse(saved!);stored.at=Date.now()-86400001;saved=JSON.stringify(stored);resetTestState();globalThis.fetch=async()=>{throw new Error('upstream secret TEST')};const fallback=await api(request('search',searchBody),env);assert.equal(fallback.status,200);const f=await fallback.json();assert.equal(f.stale,true);assert.equal(f.results.length,5);assert.ok(!JSON.stringify(f).includes('secret'));assert.equal(JSON.parse(saved!).value.facilities.length,5);}finally{globalThis.fetch=old;resetTestState()}});
test('시설 빈 응답은 정상본을 만들지 않음',async()=>{resetTestState();let writes=0;const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({facilities:{list_total_count:0,RESULT:{CODE:'INFO-000'},row:[]}});try{const r=await api(request('search',searchBody),{SEOUL_API_KEY:'TEST',HEALTH_CACHE:{get:async()=>null,put:async()=>{writes++}}});assert.equal(r.status,503);assert.equal(writes,0)}finally{globalThis.fetch=old}});
test('동일 기상 격자 중복 호출 제거 및 10분 캐시',async()=>{resetTestState();const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;await new Promise(r=>setTimeout(r,5));return Response.json({response:{header:{resultCode:'00'},body:{items:{item:['T1H','REH','PTY','RN1'].map((category,i)=>({category,obsrValue:[30,70,0,0][i],baseDate:'20260812',baseTime:'1400'}))}}}})};try{const env={KMA_AUTH_KEY:'TEST'};const [a,b]=await Promise.all([gridWeather(60,127,env),gridWeather(60,127,env)]);assert.equal(calls,1);assert.equal(a?.temperature,30);assert.equal(b?.humidity,70);await gridWeather(60,127,env);assert.equal(calls,1)}finally{globalThis.fetch=old}});
test('기상 API 오류 제한 재시도 및 요청 예산',async()=>{resetTestState();const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('unavailable')};try{assert.equal(await gridWeather(60,127,{KMA_AUTH_KEY:'TEST'},{remaining:2}),null);assert.equal(calls,2)}finally{globalThis.fetch=old}});
test('서버 호출 제한',async()=>{resetTestState();for(let n=0;n<20;n++)await api(request('address',{query:'x'}),{});assert.equal((await api(request('address',{query:'x'}),{})).status,429)});

test('기상 조회 마감 후에는 외부 호출을 시작하지 않음',async()=>{resetTestState();const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('must not call')};try{assert.equal(await gridWeather(60,127,{KMA_AUTH_KEY:'TEST'},{remaining:80,deadline:Date.now()-1}),null);assert.equal(calls,0)}finally{globalThis.fetch=old}});


test('날씨 시연은 실제 시설·현재 운영시간을 유지하고 기상 API를 호출하지 않음',async()=>{
 resetTestState();
 const real=officialSnapshot.facilities;
 const openSchedule={...real[0].schedule!,basis:'published' as const,published:{weekday:'00:00~24:00',weekend:'00:00~24:00',extra:''}};
 const indoor={...real.find(f=>f.space==='indoor'&&f.point)!,schedule:openSchedule};
 const outdoor={...real.find(f=>f.space==='outdoor'&&f.point)!,schedule:openSchedule};
 const mixed={...real.find(f=>f.id==='1414')!,schedule:openSchedule};
 const closed={...real.find(f=>f.id==='1091')!,schedule:{...openSchedule,published:{weekday:'휴관',weekend:'휴관',extra:''}}};
 const facilities=[indoor,outdoor,mixed,closed];
 const entry=JSON.stringify({at:Date.now(),value:{facilities,report:officialSnapshot.report,syncedAt:new Date().toISOString()}});
 const env:Env={SEOUL_API_KEY:'TEST',KMA_AUTH_KEY:'TEST',HEALTH_CACHE:{get:async key=>key.startsWith('facilities/')?{text:async()=>entry}:null,put:async()=>{}}};
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('unexpected upstream request');};
 try{
  for(const weatherScenario of ['clear','heat','rain','cold','dust','uv']){
   const response=await api(request('search',{...searchBody,weatherScenario}),env);
   assert.equal(response.status,200);
   const data=await response.json();
   assert.equal(data.weatherScenario,weatherScenario);
   assert.equal(data.stale,false);
   assert.equal(data.partial,false);
   assert.equal(data.checkedGrids,0);
   assert.equal(data.results.length,4);
   for(const result of data.results){
    assert.deepEqual(result.facility,facilities.find(f=>f.id===result.facility.id));
    assert.equal(result.weather.synthetic,true);
    assert.equal(result.facility.synthetic,undefined);
    assert.ok(Math.abs(Date.parse(data.evaluatedAt)-Date.now())<10000);
    assert.equal(result.weather.observedAt,data.evaluatedAt);
   }
   const byId=new Map(data.results.map((r:any)=>[r.facility.id,r] as const));
   assert.equal((byId.get(indoor.id) as any).status,'recommended');
   assert.equal((byId.get(outdoor.id) as any).status,weatherScenario==='clear'?'recommended':'weather');
   assert.equal((byId.get(mixed.id) as any).status,'recommended');
   assert.equal((byId.get(closed.id) as any).status,'closed');
   assert.equal(operating(closed.schedule,new Date(data.evaluatedAt)),false);
  }
  assert.equal(calls,0);
  const filtered=await (await api(request('search',{...searchBody,sports:outdoor.sports,weatherScenario:'rain'}),env)).json();
  assert.ok(filtered.results.every((r:any)=>r.facility.sports.some((s:string)=>outdoor.sports.includes(s))));
  const live=await (await api(request('search',searchBody),{...env,KMA_AUTH_KEY:undefined})).json();
  assert.ok(live.results.every((r:any)=>!r.weather?.synthetic&&r.weather?.temperature===null));
  assert.equal(live.weatherScenario,undefined);
  assert.equal((await api(request('search',{...searchBody,weatherScenario:'invalid'}),env)).status,400);
  assert.equal((await api(request('search',{...searchBody,weatherScenario:{temperature:99}}),env)).status,400);
 }finally{globalThis.fetch=original;resetTestState();}
});

test('시연 날씨는 현재 월 산식과 현재 시각을 적용',()=>{
 for(const at of ['2026-08-12T10:00:00+09:00','2026-11-19T10:00:00+09:00']){
  const now=new Date(at);
  for(const scenario of ['clear','heat','rain','cold'] as const){
   const weather=scenarioWeather(scenario,now);
   assert.equal(weather.synthetic,true);
   assert.equal(weather.observedAt,now.toISOString());
   assert.ok(weather.windSpeed!==null);
   assert.match(weather.formula,/시연 설정/);
   if(at.includes('-08-'))assert.equal(weather.thermalBasis,'summer');
   else assert.equal(weather.thermalBasis,scenario==='cold'?'winter':'air');
  }
 }
});
