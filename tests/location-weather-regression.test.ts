import test from 'node:test';
import assert from 'node:assert/strict';
import {addressKey} from '../lib/address-key';
import {cycles} from '../lib/weather';
import {gridWeather,resetTestState} from '../server/api';
import {officialSnapshot} from '../lib/official';
import {facilityInSeoul,inSeoul} from '../lib/geo';
test('단순 경계 밖 공식 시설은 300m 이내·공식 일치 검증시에만 허용',()=>{
 const f=officialSnapshot.facilities.find(f=>f.id==='1501')!;
 assert.ok(f.point);assert.equal(inSeoul(f.point!),false);assert.equal(facilityInSeoul(f),true);
 assert.equal(facilityInSeoul({...f,officialBoundaryVerified:false}),false);
 assert.equal(facilityInSeoul({...f,point:{lat:35,lng:129}}),false);
});
test('주소 건물번호 및 지하·층 표기; 지번을 도로명으로 오인하지 않음',()=>{
 assert.equal(addressKey('서울 용산구 두텁바위로 25 지하2층 수영장'),addressKey('서울특별시 용산구 두텁바위로 25'));
 assert.notEqual(addressKey('서울 용산구 두텁바위로 25'),addressKey('서울 용산구 두텁바위로 250'));
 assert.equal(addressKey('서울특별시 노원구 공릉동 63-1'),null);
 assert.equal(addressKey('서울특별시 동작구 사당로27길 지하103'),'동작구|사당로27길|103');
});
test('10분 관측 주기 및 전날 fallback',()=>{
 assert.deepEqual(cycles(new Date('2026-11-14T17:47:00+09:00'))[0],{date:'20261114',time:'1740'});
 assert.deepEqual(cycles(new Date('2026-11-15T00:04:00+09:00'))[0],{date:'20261114',time:'2350'});
});
test('최신 주기 결측이면 바로 전 10분 관측을 조회; 시간별 캐시 키 분리',async()=>{
 resetTestState();const old=globalThis.fetch;const queries:string[]=[],keys:string[]=[];
 globalThis.fetch=async(input)=>{const u=new URL(String(input));queries.push(u.searchParams.get('base_time')!);return Response.json(queries.length===1?{response:{header:{resultCode:'03'}}}:{response:{header:{resultCode:'00'},body:{items:{item:Object.entries({T1H:12,REH:80,WSD:2,PTY:1,RN1:.5}).map(([category,obsrValue])=>({category,obsrValue,baseDate:u.searchParams.get('base_date'),baseTime:u.searchParams.get('base_time')}))}}}})};
 try{const w=await gridWeather(61,127,{KMA_AUTH_KEY:'TEST',HEALTH_CACHE:{get:async(k)=>{keys.push(k);return null},put:async()=>{}}});assert.equal(w?.rain,.5);assert.equal(w?.pty,1);assert.equal(queries.length,2);assert.match(keys[0],/ten-minute-v3\/61\/127\/\d{8}\/\d{4}$/);assert.notEqual(queries[0],queries[1]);}finally{globalThis.fetch=old;resetTestState();}
});
