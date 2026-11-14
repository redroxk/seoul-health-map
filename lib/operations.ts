import {parseInterval} from './engine';
import type {Schedule,Facility} from './model';
export {simpleHours as parseSimpleHours} from './published-hours';
import {simpleHours as parseSimpleHours} from './published-hours';
// Parse only unambiguous intervals. Raw official text is always retained.
// Building hours alone never establish public-access hours or holiday rules.
export function officialSchedule(weekday:string,weekend:string,extra=''):Schedule {const wd=parseSimpleHours(weekday),we=parseSimpleHours(weekend);return {basis:'published',published:{weekday,weekend,extra},weekly:Object.fromEntries(Array.from({length:7},(_,i)=>[String(i),i===0||i===6?we:wd]).filter(([,v])=>v!==null)),exceptions:{},holidays:null,holidayIntervals:null,season:null,validFrom:'',validTo:'',publicAccess:null,conflict:false};}
export type Override={id:string;expectedName?:string;expectedAddress?:string;source:string;verifiedAt:string;validFrom:string;validTo:string;reason:string;schedule?:Schedule;sports?:string[];sportSpaces?:Facility['sportSpaces'];point?:Facility['point']};
export function applyOverrides(f:Facility,overrides:Override[],now=new Date()):Facility{const matches=overrides.filter(o=>o.id===f.id);if(matches.length!==1)return f;const o=matches[0],day=new Date(now.getTime()+9*3600000).toISOString().slice(0,10);if((o.expectedName&&o.expectedName!==f.name)||(o.expectedAddress&&o.expectedAddress!==f.address)||!o.source||!o.reason||!Number.isFinite(Date.parse(o.verifiedAt))||day<o.validFrom||day>o.validTo)return f;return {...f,...(o.schedule?{schedule:o.schedule}:{}),...(o.sports?{sports:o.sports}:{}),...(o.sportSpaces?{sportSpaces:o.sportSpaces}:{}),...(o.point?{point:o.point}:{}),quality:[...f.quality,`검증 보완: ${o.reason} (${o.verifiedAt})`]};}
