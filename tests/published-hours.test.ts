import test from 'node:test';import assert from 'node:assert/strict';
import {publishedHours,simpleHours} from '../lib/published-hours';
import {officialSnapshot} from '../lib/official';
import {operating,evaluate} from '../lib/engine';
test('연중무휴와 24시간을 구분하며 명시적 상시개방만 온종일 처리',()=>{
 assert.equal(simpleHours('연중무휴'),null);assert.deepEqual(simpleHours('연중무휴 (상시)'),['00:00~24:00']);assert.deepEqual(simpleHours('06:00~22:00 (연중무휴)'),['06:00~22:00']);
 assert.equal(simpleHours('일몰 시까지'),null);
});
test('토·일 별도 시간 및 휴관, 공휴일 주석의 요일 오인 방지',()=>{
 const s='토요일 06:00~18:00 / 일요일 및 공휴일 휴관';assert.deepEqual(publishedHours(s,6,11),['06:00~18:00']);assert.deepEqual(publishedHours(s,0,11),[]);
 assert.deepEqual(publishedHours('토 10:00~19:00, 일 미운영',0,11),[]);
 assert.deepEqual(publishedHours('09:00~18:00 / 공휴일 휴관',6,11),['09:00~18:00']);
});
test('월별 계절 시간과 연말 넘김, 계절 범위 불명은 미확인',()=>{
 const s='4월~9월 / 06:00~20:0010월~다음 해 3월 / 07:00~17:00';assert.deepEqual(publishedHours(s,6,11),['07:00~17:00']);assert.deepEqual(publishedHours(s,6,4),['06:00~20:00']);
 assert.deepEqual(publishedHours('동절기 07:00~17:00, 하절기 06:00~20:00',6,1,'동절기 : 10월~다음 해 3월하절기 : 4월~9월'),['07:00~17:00']);
 assert.equal(publishedHours('동절기 07:00~17:00, 하절기 06:00~20:00',6,1),null);
});
test('간데메공원은 대표좌표 출처를 명시하고 정상 온도에서 추천 후보',()=>{
 const f=officialSnapshot.facilities.find(f=>f.id==='1091')!;const now=new Date('2026-11-14T10:00:00+09:00');assert.ok(f.point);assert.ok(f.quality.some(x=>x.includes('공원 대표좌표')));assert.equal(operating(f.schedule,now),true);
 const r=evaluate(f,{lat:37.58,lng:127.05},['농구'],now,{temperature:12,humidity:60,windSpeed:1,thermalBasis:'air',apparent:null,pty:0,rain:0,observedAt:now.toISOString(),receivedAt:now.toISOString(),synthetic:false,formula:'test'});assert.equal(r.status,'recommended');
});
