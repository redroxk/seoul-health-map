import test from 'node:test';
import assert from 'node:assert/strict';
import {winterApparentTemperature,weatherDecision,operating} from '../lib/engine';
import {officialSchedule} from '../lib/operations';
import {parseWeather} from '../lib/weather';
function weather(date:string,t:string,wind:string,rh='70'){
 return parseWeather({response:{header:{resultCode:'00'},body:{items:{item:Object.entries({T1H:t,WSD:wind,REH:rh,PTY:'0',RN1:'0'}).map(([category,obsrValue])=>({category,obsrValue,baseDate:date,baseTime:'1200'}))}}}});
}
test('겨울 풍속 단위 환산 및 적용 범위',()=>{
 // KMA published table: −10℃, 8.3m/s → rounded −20℃.
 assert.equal(Math.round(winterApparentTemperature(-10,8.3)!),-20);
 assert.equal(winterApparentTemperature(11,3),null);
 assert.equal(winterApparentTemperature(-10,1.29),null);
 assert.notEqual(winterApparentTemperature(10,1.3),null);
 assert.equal(winterApparentTemperature(-10,null),null);
});
test('계절 경계·겨울 기온 대체 명시·결측은 통과시키지 않음',()=>{
 for(const date of ['20260501','20260930'])assert.equal(weather(date,'30','2').thermalBasis,'summer');
 for(const date of ['20261001','20260430','20261114'])assert.equal(weather(date,'-10','5').thermalBasis,'winter');
 const mild=weather('20261114','12','2');assert.equal(mild.apparent,null);assert.equal(mild.thermalBasis,'air');
 const calm=weather('20261114','-13','0');assert.equal(calm.thermalBasis,'air');assert.equal(weatherDecision(calm,new Date(calm.observedAt)),'blocked');
 const missing=weather('20261114','-5','-999');assert.equal(weatherDecision(missing,new Date(missing.observedAt)),'unknown');
 assert.equal(weatherDecision(mild,new Date(mild.observedAt)),'pass');
});
test('한파 임계 비교는 반올림 없이 −12도 이하',()=>{
 const w=weather('20261114','-5','5');for(const [value,status]of [[-11.999,'pass'],[-12,'blocked'],[-12.001,'blocked']]as const)assert.equal(weatherDecision({...w,apparent:value},new Date(w.observedAt)),status);
});
test('공개 운영시간은 미확인 휴일·개방여부로 차단하지 않으며 실제 예외는 유지',()=>{
 const s=officialSchedule('09:00~18:00','00:00~24:00');
 assert.equal(operating(s,new Date('2026-11-13T10:00:00+09:00')),true);
 assert.equal(operating(s,new Date('2026-11-13T19:00:00+09:00')),false);
 assert.equal(operating(s,new Date('2026-11-14T01:00:00+09:00')),true);
 s.exceptions['2026-11-14']=[];assert.equal(operating(s,new Date('2026-11-14T01:00:00+09:00')),false);
 const partial=officialSchedule('일몰까지','09:00~18:00');assert.equal(operating(partial,new Date('2026-11-14T10:00:00+09:00')),true);
 assert.equal(operating(partial,new Date('2026-11-13T10:00:00+09:00')),null);
});
