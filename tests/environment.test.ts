import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAirQuality,parseUv,districtFor} from '../lib/environment';
import {evaluate,weatherDecision} from '../lib/engine';
import {demoFacilities,demoOrigin,demoTime,demoWeather} from '../lib/demo';
import {scenarioWeather} from '../lib/weather-scenarios';
import {environmentData,resetTestState} from '../server/api';

const now=new Date(demoTime);
const observedAt=now.toISOString();
const reading=(value:number)=>({value,observedAt,source:'test'});
const weather={...demoWeather('clear'),environment:{pm10:reading(30),uv:reading(3)}};

test('PM10 81 및 UV-B 8 경계값과 독립 차단',()=>{
 for(const [value,expected]of [[80.999,'pass'],[81,'blocked'],[81.001,'blocked']] as const)assert.equal(weatherDecision({...weather,environment:{...weather.environment,pm10:reading(value)}},now),expected);
 for(const [value,expected]of [[7.999,'pass'],[8,'blocked'],[8.001,'blocked']] as const)assert.equal(weatherDecision({...weather,environment:{...weather.environment,uv:reading(value)}},now),expected);
 assert.equal(weatherDecision({...weather,environment:{pm10:null,uv:reading(8)}},now),'blocked');
 assert.equal(weatherDecision({...weather,apparent:null,environment:{pm10:reading(81),uv:null}},now),'blocked');
 assert.equal(weatherDecision({...weather,environment:{pm10:null,uv:reading(3)}},now),'unknown');
 assert.equal(weatherDecision({...weather,environment:{pm10:reading(30),uv:null}},now),'unknown');
 const stale={...reading(100),observedAt:new Date(now.getTime()-10800001).toISOString()};
 assert.equal(weatherDecision({...weather,environment:{pm10:stale,uv:reading(3)}},now),'unknown');
 const future={...reading(9),observedAt:new Date(now.getTime()+60001).toISOString()};
 assert.equal(weatherDecision({...weather,environment:{pm10:reading(30),uv:future}},now),'unknown');
});

test('환경 제약은 야외 제외·실내 추천·혼합시설 실내 안내',()=>{
 for(const scenario of ['dust','uv'] as const){
  const w=scenarioWeather(scenario,now);
  const outdoor=evaluate(demoFacilities[1],demoOrigin,[],now,w);
  assert.equal(outdoor.status,'weather');
  assert.match(outdoor.reasons.join(' '),scenario==='dust'?/PM10/:/UV-B/);
  assert.equal(evaluate(demoFacilities[0],demoOrigin,[],now,w).status,'recommended');
  const mixed=evaluate(demoFacilities[7],demoOrigin,[],now,w);
  assert.equal(mixed.status,'recommended');
  assert.match(mixed.reasons.join(' '),/실내 공간만/);
 }
});

test('자외선은 복사량 UVB 대신 6번째 UV-B 지수·서울 관측소 사용',()=>{
 assert.equal(parseUv('#header\n202608121400 108 12.4 7.2 -999 8.0 0 20 20')?.value,8);
 assert.equal(parseUv('202608121400 108 99 7 -999 -999 0 20 20'),null);
 assert.equal(parseUv('202608121400 185 12 7 -999 9 0 20 20'),null);
 assert.equal(parseUv('Access denied'),null);
});

test('PM10 파서는 음수·결측 제거, 시설 주소로 자치구 연결',()=>{
 const air=parseAirQuality({RealtimeCityAir:{RESULT:{CODE:'INFO-000'},row:[{MSRSTN_NM:'은평구',MSRMT_DT:'202608121400',PM:81},{MSRSTN_NM:'중구',MSRMT_DT:'202608121400',PM:-999},{MSRSTN_NM:'서초구',MSRMT_DT:'202608121400',PM:''}]}});
 assert.equal(air['은평구'].value,81);
 assert.equal(air['중구'],undefined);
 assert.equal(air['서초구'],undefined);
 assert.equal(districtFor({...demoFacilities[0],district:'은평',address:'서울특별시 은평구 통일로 1078'}),'은평구');
});

test('환경 API는 동일 검색 중 중복 제거 및 캐시, 키를 응답에 포함하지 않음',async()=>{
 resetTestState();
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async input=>{
  calls++;
  return String(input).includes('kma_sfctm_uv')?new Response('202608121400 108 0.001 0.001 -999 9.0 0 20 20'):Response.json({RealtimeCityAir:{RESULT:{CODE:'INFO-000'},row:[{MSRSTN_NM:'은평구',MSRMT_DT:'202608121400',PM:100}]}});
 };
 try{
  const env={SEOUL_API_KEY:'secret-air',KMA_AUTH_KEY:'secret-uv'};
  const [a,b]=await Promise.all([environmentData(env),environmentData(env)]);
  assert.equal(calls,2);
  assert.equal(a.air['은평구'].value,100);
  assert.equal(b.uv?.value,9);
  assert.ok(!JSON.stringify(a).includes('secret'));
  await environmentData(env);
  assert.equal(calls,2);
 }finally{globalThis.fetch=original;resetTestState();}
});
