import test from 'node:test';import assert from 'node:assert/strict';
import {apparentTemperature,winterApparentTemperature,distance,evaluate,operating,parseInterval,rank,weatherDecision} from '../lib/engine';
import {demoFacilities,demoOrigin,demoTime,demoWeather} from '../lib/demo';
import {cycles,parseWeather,rainAmount} from '../lib/weather';
import {toGrid,inSeoul} from '../lib/geo';
import {joinIndoor,snapshot} from '../lib/data';
import {normalizeOfficial,officialSnapshot} from '../lib/official';
import {parseSimpleHours,applyOverrides,officialSchedule} from '../lib/operations';
import sample from '../data/evidence/seoul-sample.json';
import type {Facility,Schedule,Weather} from '../lib/model';
const now=new Date(demoTime),base=demoFacilities[0],weather=demoWeather('clear');
function schedule(weekly:string[]=['09:00~12:00','13:00~18:00']):Schedule{return {weekly:Object.fromEntries(Array.from({length:7},(_,d)=>[String(d),weekly])),exceptions:{},holidays:{'2026-08-11':false,'2026-08-12':false,'2026-08-13':false,'2026-08-15':true},holidayIntervals:null,season:null,validFrom:'2026-01-01',validTo:'2026-12-31',publicAccess:true,conflict:false}}
const at=(t:string)=>new Date(`2026-08-12T${t}:00+09:00`);
test('운영 시작 포함·종료 제외·점심 휴장',()=>{const s=schedule();for(const [time,expected]of [['08:59',false],['09:00',true],['11:59',true],['12:00',false],['12:59',false],['13:00',true],['18:00',false]] as const)assert.equal(operating(s,at(time)),expected,time)});
test('자정 넘김과 24:00; 오늘 정규 휴무에도 전날 구간 이어짐',()=>{const s=schedule(['22:00~02:00']);assert.equal(operating(s,at('01:59')),true);assert.equal(operating(s,at('02:00')),false);s.weekly['3']=[];assert.equal(operating(s,at('01:00')),true);s.exceptions['2026-08-12']=[];assert.equal(operating(s,at('01:00')),false);assert.equal(operating(schedule(['00:00~24:00']),at('23:59')),true);assert.equal(parseInterval('24:00~25:00'),null)});
test('날짜 예외·공휴일·계절·유효기간·일반인 개방·충돌',()=>{const s=schedule();assert.equal(operating(s,new Date('2026-08-15T10:00:00+09:00')),null);s.holidayIntervals=[];assert.equal(operating(s,new Date('2026-08-15T10:00:00+09:00')),false);s.exceptions['2026-08-15']=['09:00~11:00'];assert.equal(operating(s,new Date('2026-08-15T10:00:00+09:00')),true);assert.equal(operating({...s,holidays:null},at('10:00')),null);assert.equal(operating({...s,publicAccess:null},at('10:00')),null);assert.equal(operating({...s,validTo:'2025-12-31'},at('10:00')),null);assert.equal(operating({...s,conflict:true},at('10:00')),null);assert.equal(operating({...s,season:{from:'06-01',to:'07-31'}},at('10:00')),false)});
test('33℃ 직전·동일·초과; 기온 대신 체감 사용; 반올림하지 않음',()=>{for(const [value,status]of [[32.999,'pass'],[33,'blocked'],[33.001,'blocked']]as const)assert.equal(weatherDecision({...weather,temperature:25,apparent:value},now),status);assert.equal(weatherDecision({...weather,temperature:36,apparent:32},now),'pass');assert.equal(weatherDecision({...weather,apparent:null},now),'unknown');assert.equal(weatherDecision({...weather,apparent:NaN},now),'unknown')});
test('기상청 여름 산식 독립 계산 기준과 결측',()=>{assert.ok(Math.abs(apparentTemperature(30,70)!-31.289415783658153)<0.00000001);assert.equal(apparentTemperature(null,70),null);assert.equal(apparentTemperature(30,101),null);assert.ok(apparentTemperature(34,70)!>33)});
test('강수 관측·미량 강수는 제외; 결측과 오래된 관측은 확인 필요',()=>{for(const pty of [1,2,3,4,5,6,7])assert.equal(weatherDecision({...weather,pty,rain:0},now),'blocked');assert.equal(weatherDecision({...weather,rain:.1},now),'blocked');assert.equal(weatherDecision({...weather,rain:null,rainTrace:true},now),'blocked');assert.equal(weatherDecision({...weather,rain:null},now),'unknown');assert.equal(weatherDecision({...weather,pty:null},now),'unknown');assert.equal(weatherDecision({...weather,pty:1,apparent:null},now),'blocked');assert.equal(weatherDecision({...weather,observedAt:new Date(now.getTime()-5400001).toISOString()},now),'unknown');assert.equal(weatherDecision({...weather,unavailable:true},now),'unknown');const good=demoFacilities.map(f=>evaluate(f,demoOrigin,[],now,demoWeather('rain'))).filter(r=>r.status==='recommended');assert.equal(good.length,4);assert.ok(good.every(r=>r.facility.space==='indoor'||r.facility.space==='mixed'));});
test('실내 대안·혼합시설의 종목별 판정·미확인 공간',()=>{assert.equal(evaluate(base,demoOrigin,[],now,null).status,'recommended');const mixed:Facility={...base,space:'mixed',sports:['수영','농구'],sportSpaces:{수영:'indoor',농구:'outdoor'}};const r=evaluate(mixed,demoOrigin,['수영','농구'],now,demoWeather('heat'));assert.equal(r.status,'recommended');assert.deepEqual(r.eligibleSports,['수영']);assert.equal(evaluate(mixed,demoOrigin,['농구'],now,demoWeather('heat')).status,'recommended');assert.equal(evaluate({...mixed,sportSpaces:{}},demoOrigin,[],now,weather).status,'recommended');assert.equal(evaluate({...mixed,sportSpaces:{}},demoOrigin,['농구'],now,weather).status,'unknown')});
test('전체 후보 판단 후 거리순 추천; 더 먼 실내 유지; 0개',()=>{const ranked=rank(demoFacilities.map(f=>evaluate(f,demoOrigin,[],now,demoWeather('heat'))));const good=ranked.filter(r=>r.status==='recommended');assert.equal(good.length,4);assert.ok(good.every(r=>r.facility.space==='indoor'||r.facility.space==='mixed'));assert.ok(good.every((r,i)=>!i||r.distance!>=good[i-1].distance!));assert.equal(demoFacilities.filter(f=>f.sports.includes('골프')).length,0);assert.equal(evaluate({...base,point:null},demoOrigin,[],now,weather).status,'unknown');assert.equal(evaluate({...base,point:{lat:35,lng:129}},demoOrigin,[],now,weather).status,'unknown');assert.ok(distance(demoOrigin,{lat:37.5665,lng:127})>1000)});
test('공식 API 필드 유지, CSV left join, 새 ID·중복·충돌',()=>{const api=sample.facilities.row.map(r=>normalizeOfficial(r,'2026-11-09T09:53:00Z'));const joined=joinIndoor(api,snapshot,true);assert.equal(joined.facilities.length,5);assert.ok(joined.facilities[0].hoursRaw.includes('06:00~21:30'));assert.equal(joined.facilities[0].space,'indoor');const newFacility={...base,id:'new-live',space:'indoor' as const};assert.equal(joinIndoor([newFacility],snapshot,true).facilities[0].space,'unknown');const duplicate=joinIndoor([base],[base,base],true);assert.equal(duplicate.facilities.length,1);assert.equal(duplicate.facilities[0].space,'unknown');assert.equal(duplicate.report.duplicateIds.length,1);const conflict=joinIndoor([{...base,space:'outdoor'}],[base],true);assert.deepEqual(conflict.report.conflicts,[base.id]);assert.equal(conflict.facilities[0].space,'indoor');assert.equal(joinIndoor([base],[base],false).report.matched,0);assert.equal(new Set(officialSnapshot.facilities.map(f=>f.id)).size,897)});
test('운영 원문 해석 불가 및 출처 없는 보완 거절',()=>{assert.deepEqual(parseSimpleHours('09:00~12:00;13:00~18:00'),['09:00~12:00','13:00~18:00']);assert.equal(parseSimpleHours('일몰 시까지'),null);assert.deepEqual(parseSimpleHours('휴관'),[]);assert.equal(applyOverrides(base,[{id:base.id,source:'',verifiedAt:'2026-08-12',validFrom:'2026-01-01',validTo:'2026-12-31',reason:'test',sports:['골프']}],now),base)});
function payload(extra:Record<string,unknown>={}){return {response:{header:{resultCode:'00'},body:{items:{item:Object.entries({T1H:'30',REH:'70',PTY:'0',RN1:'0',...extra}).map(([category,obsrValue])=>({category,obsrValue,baseDate:'20260812',baseTime:'1400'}))}}}}}
test('날씨 파서: 동일시각·결측 sentinel·형태·오류',()=>{const p=parseWeather(payload(),now);assert.equal(p.temperature,30);assert.equal(p.humidity,70);assert.equal(parseWeather(payload({RN1:''}),now).rain,null);assert.equal(parseWeather(payload({T1H:'-999'}),now).apparent,null);assert.equal(parseWeather(payload({RN1:'900'}),now).rain,null);assert.equal(parseWeather(payload({PTY:'4'}),now).pty,4);const trace=parseWeather(payload({RN1:'1mm 미만'}),now);assert.equal(trace.rain,null);assert.equal(trace.rainTrace,true);const mixed=payload();mixed.response.body.items.item[1].baseTime='1300';assert.throws(()=>parseWeather(mixed));assert.throws(()=>parseWeather({response:{header:{resultCode:'03'}}}));assert.equal(rainAmount(null),null)});
test('10분 관측·5분 발표 여유; KST 날짜 전환',()=>{assert.deepEqual(cycles(new Date('2026-08-12T00:05:00+09:00'))[0],{date:'20260812',time:'0000'});assert.deepEqual(cycles(new Date('2026-08-12T00:10:00+09:00'))[0],{date:'20260812',time:'0000'})});
test('서울 경계 및 공식 격자 기준점',()=>{assert.equal(inSeoul(demoOrigin),true);assert.equal(inSeoul({lat:35.1,lng:129.1}),false);assert.deepEqual(toGrid({lat:37.579871,lng:126.989352}),{nx:60,ny:127})});


test('종목 미선택은 종목 미분류 시설도 공간·운영·날씨로 평가',()=>{
 const unclassified:Facility={...base,sports:[],space:'outdoor'};
 const result=evaluate(unclassified,demoOrigin,[],now,weather);
 assert.equal(result.status,'recommended');
 assert.deepEqual(result.eligibleSports,[]);
 assert.equal(evaluate(unclassified,demoOrigin,[],now,demoWeather('rain')).status,'weather');
 assert.equal(evaluate(unclassified,demoOrigin,[],now,demoWeather('heat')).status,'weather');
 assert.equal(evaluate(unclassified,demoOrigin,[],now,null).status,'unknown');
 assert.equal(evaluate({...unclassified,space:'indoor'},demoOrigin,[],now,null).status,'recommended');
 assert.equal(evaluate({...unclassified,point:null},demoOrigin,[],now,weather).status,'unknown');
 assert.equal(evaluate({...unclassified,schedule:null},demoOrigin,[],now,weather).status,'unknown');
 assert.equal(evaluate(unclassified,demoOrigin,['농구'],now,weather).status,'unknown');
});

test('은평인공암벽장은 악천후에도 실내 이용 안내와 함께 추천',()=>{
 const facility=officialSnapshot.facilities.find(f=>f.id==='1414')!;
 assert.equal(facility.name,'은평인공암벽장');
 assert.deepEqual(facility.sports,[]);
 assert.equal(facility.space,'mixed');
 assert.equal(evaluate(facility,demoOrigin,[],now,weather).status,'recommended');
 const rainy=evaluate(facility,demoOrigin,[],now,demoWeather('rain'));
 assert.equal(rainy.status,'recommended');
 assert.match(rainy.reasons.join(' '),/실내 공간만 이용 가능/);
 assert.equal(evaluate(facility,demoOrigin,[],at('23:00'),weather).status,'closed');
});


test('혼합시설 악천후 추천은 실내만 안내하며 야외 종목을 이용 가능으로 표시하지 않음',()=>{
 const mixed:Facility={...base,space:'mixed',sports:['수영','농구'],sportSpaces:{수영:'indoor',농구:'outdoor'}};
 for(const weather of [demoWeather('rain'),demoWeather('heat'),{...demoWeather('clear'),apparent:-12}]){
  const result=evaluate(mixed,demoOrigin,['수영','농구'],now,weather);
  assert.equal(result.status,'recommended');
  assert.deepEqual(result.eligibleSports,['수영']);
  assert.match(result.reasons.join(' '),/혼합시설.*실내 공간만 이용 가능/);
  const outdoorSport=evaluate(mixed,demoOrigin,['농구'],now,weather);
  assert.equal(outdoorSport.status,'recommended');
  assert.deepEqual(outdoorSport.eligibleSports,[]);
  assert.match(outdoorSport.reasons.join(' '),/실내 제공 종목/);
 }
 const noSpaces={...mixed,sportSpaces:{}};
 assert.equal(evaluate(noSpaces,demoOrigin,['농구'],now,demoWeather('rain')).status,'recommended');
 assert.equal(evaluate(noSpaces,demoOrigin,[],now,null).status,'unknown');
 assert.equal(evaluate({...mixed,point:null},demoOrigin,[],now,demoWeather('rain')).status,'unknown');
 assert.equal(evaluate(mixed,demoOrigin,[],at('23:00'),demoWeather('rain')).status,'closed');
 assert.doesNotMatch(evaluate(mixed,demoOrigin,[],now,demoWeather('clear')).reasons.join(' '),/실내 공간만/);
});
