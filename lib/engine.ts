import {environmentalExclusions,readingIsCurrent} from './environment';
import {publishedHours} from './published-hours';
import rules from '../config/rules.json';
import {facilityInSeoul} from './geo';
import type {Facility,Point,Weather,Result,Schedule,Space} from './model';
export function apparentTemperature(t:number|null,rh:number|null){if(t===null||rh===null||!Number.isFinite(t)||!Number.isFinite(rh)||rh<0||rh>100||t< -50||t>60)return null;const tw=t*Math.atan(.151977*Math.sqrt(rh+8.313659))+Math.atan(t+rh)-Math.atan(rh-1.67633)+.00391838*rh**1.5*Math.atan(.023101*rh)-4.686035;return -.2442+.55399*tw+.45535*t-.0022*tw**2+.00278*tw*t+3;}
export function winterApparentTemperature(t:number|null,wind:number|null){if(t===null||wind===null||!Number.isFinite(t)||!Number.isFinite(wind)||t< -50||t>10||wind<1.3||wind>100)return null;const v=(wind*3.6)**.16;return 13.12+.6215*t-11.37*v+.3965*v*t;}
export function distance(a:Point,b:Point){const r=Math.PI/180;const x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
export const validPoint=(p:Point|null):p is Point=>!!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
export function kst(d:Date){return new Date(d.getTime()+9*3600000)}
export function parseInterval(raw:string):[number,number]|null {const m=/^(\d{1,2}):(\d{2})~(\d{1,2}):(\d{2})$/.exec(raw);if(!m)return null;const [h,a,j,b]=m.slice(1).map(Number);if(h>23||j>24||a>59||b>59||(j===24&&b!==0))return null;const s=h*60+a;let e=j*60+b;if(e===s)return null;if(e<s)e+=1440;return [s,e]}
function intervals(s:Schedule,date:Date):string[]|null {const day=date.toISOString().slice(0,10);if(s.basis==='published'){if(s.conflict||s.publicAccess===false||(s.validFrom&&day<s.validFrom)||(s.validTo&&day>s.validTo))return null;if(day in s.exceptions)return s.exceptions[day];if(s.holidays?.[day]===true)return s.holidayIntervals;if(s.season){const md=day.slice(5),{from,to}=s.season;if(!(from<=to?md>=from&&md<=to:md>=from||md<=to))return [];}return s.published?publishedHours(date.getUTCDay()===0||date.getUTCDay()===6?s.published.weekend:s.published.weekday,date.getUTCDay(),date.getUTCMonth()+1,s.published.extra):s.weekly[String(date.getUTCDay())]??null;}if(day<s.validFrom||day>s.validTo||s.conflict||s.publicAccess!==true)return null;if(day in s.exceptions)return s.exceptions[day];if(!s.holidays||!(day in s.holidays))return null;if(s.holidays[day])return s.holidayIntervals;if(s.season){const md=day.slice(5),{from,to}=s.season;const applies=from<=to?md>=from&&md<=to:md>=from||md<=to;if(!applies)return [];}return s.weekly[String(date.getUTCDay())]??null;}
export function operating(s:Schedule|null,now:Date):boolean|null {if(!s)return null;const d=kst(now),minute=d.getUTCHours()*60+d.getUTCMinutes();const today=intervals(s,d);if(today===null)return null;const parsed=today.map(parseInterval);if(parsed.some(x=>!x))return null;if(parsed.some(x=>x&&minute>=x[0]&&minute<x[1]))return true;const day=d.toISOString().slice(0,10);if(day in s.exceptions||s.holidays?.[day])return false;const prev=intervals(s,new Date(d.getTime()-86400000));if(prev===null)return null;const ps=prev.map(parseInterval);if(ps.some(x=>!x))return null;return ps.some(x=>x&&x[1]>1440&&minute+1440>=x[0]&&minute+1440<x[1]);}
export function weatherDecision(w:Weather|null,now:Date):'pass'|'blocked'|'unknown' {
 if(w&&environmentalExclusions(w,now).length)return 'blocked';
 if(!w||w.unavailable||!Number.isFinite(Date.parse(w.observedAt))||now.getTime()-Date.parse(w.observedAt)>rules.maxWeatherAgeMs||Date.parse(w.observedAt)>now.getTime()+60000)return 'unknown';
 if(rules.rainExclusion){
  if((w.pty!==null&&w.pty>0)||(w.rain!==null&&w.rain>0)||w.rainTrace)return 'blocked';
  if(w.pty===null||w.rain===null)return 'unknown';
 }
 const value=w.thermalBasis==='air'?w.temperature:w.apparent;
 if(value===null||!Number.isFinite(value))return 'unknown';
 if(value>=rules.heatThreshold||value<=rules.coldThreshold)return 'blocked';
 if(w.environment&&(!readingIsCurrent(w.environment.pm10,now,rules.maxPm10AgeMs)||!readingIsCurrent(w.environment.uv,now,rules.maxUvAgeMs)))return 'unknown';
 return 'pass';
}
export function evaluate(f:Facility,origin:Point,selected:string[],now:Date,w:Weather|null):Result {
 const r:Result={facility:f,distance:validPoint(f.point)?distance(origin,f.point):null,status:'unknown',reasons:[],eligibleSports:[],weather:w};
 const sports=selected.length?f.sports.filter(s=>selected.includes(s)):f.sports;
 if(selected.length&&!sports.length)r.reasons.push('선택한 종목 제공 여부 확인 필요');
 if(!f.address.startsWith('서울')||(validPoint(f.point)&&!facilityInSeoul(f)))r.reasons.push('서울 소재 확인 필요');
 if(!validPoint(f.point))r.reasons.push('시설 좌표 확인 필요');
 const open=operating(f.schedule,now);
 if(open===null)r.reasons.push('공개 운영시간 해석 또는 적용 여부 확인 필요');
 if(open===false){r.status='closed';r.reasons.push('현재 운영시간 아님');return r;}
 if(r.reasons.length)return r;
 // Without a sport filter, facilities outside the sport catalogue remain candidates.
 const spaces=sports.length?sports.map(sport=>({sport,space:f.space==='mixed'?(f.sportSpaces[sport]??(selected.length?'unknown':'mixed')):f.space})):[{sport:null,space:f.space}];
 const indoorOnly=f.space==='mixed'&&weatherDecision(w,now)==='blocked';
 let available=indoorOnly,blocked=false,unknown=false;
 for(const {sport,space} of spaces){
  let usable=space==='indoor';
  if(space==='outdoor'||space==='mixed'){
   const decision=weatherDecision(w,now);
   usable=decision==='pass';
   if(decision==='blocked'&&space==='outdoor')blocked=true;
   else if(decision!=='pass')unknown=true;
  }else if(space==='unknown')unknown=true;
  if(usable){available=true;if(sport)r.eligibleSports.push(sport);}
 }
 if(available){
  r.status='recommended';
  r.reasons=indoorOnly
   ?['실내·실외 혼합시설입니다. 현재 악천후로 실내 공간만 이용 가능합니다. 실내 제공 종목·예약·임시휴관 여부는 방문 전 확인해주세요.']
   :['공개 운영시간·기상 기준 충족 · 예약·임시휴관·일반인 개방 여부 별도 확인'];
 }else if(unknown){
  r.reasons=['실내외 이용 공간 또는 시설 위치 기상·미세먼지·자외선 자료 확인 필요'];
 }else if(blocked){
  r.status='weather';
  r.reasons=w&&environmentalExclusions(w,now).length?environmentalExclusions(w,now):[w&&((w.pty!==null&&w.pty>0)||(w.rain!==null&&w.rain>0)||w.rainTrace)?'비·눈 또는 미량 강수 관측으로 야외 비추천':'폭염·한파 기준(33℃ 이상 또는 −12℃ 이하)으로 야외 비추천'];
 }
 return r;
}
export function rank(results:Result[]){return results.sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||a.facility.id.localeCompare(b.facility.id));}
export const formatDistance=(m:number|null)=>m===null?'거리 미확인':m<1000?`${Math.round(m)} m`:`${(m/1000).toFixed(1)} km`;
