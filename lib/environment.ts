import type {EnvironmentReading,Facility,Weather} from './model';
import rules from '../config/rules.json';
import {numeric} from './weather';

export function readingIsCurrent(reading:EnvironmentReading|null|undefined,now:Date,maxAge:number):reading is EnvironmentReading {
 if(!reading||!Number.isFinite(reading.value))return false;
 const age=now.getTime()-Date.parse(reading.observedAt);
 return Number.isFinite(age)&&age>=-60000&&age<=maxAge;
}
export function environmentalExclusions(w:Weather,now:Date):string[] {
 const reasons:string[]=[];
 if(readingIsCurrent(w.environment?.pm10,now,rules.maxPm10AgeMs)&&w.environment.pm10.value>=rules.pm10Threshold)reasons.push('미세먼지 PM10 '+w.environment.pm10.value+'㎍/㎥ · 81㎍/㎥ 이상으로 야외 비추천');
 if(readingIsCurrent(w.environment?.uv,now,rules.maxUvAgeMs)&&w.environment.uv.value>=rules.uvThreshold)reasons.push('UV-B 지수 '+w.environment.uv.value+' · 8 이상으로 야외 비추천');
 return reasons;
}
function observationTime(value:unknown):string|null {
 const text=String(value??'');
 if(!/^\d{12}$/.test(text))return null;
 const iso=text.slice(0,4)+'-'+text.slice(4,6)+'-'+text.slice(6,8)+'T'+text.slice(8,10)+':'+text.slice(10,12)+':00+09:00';
 const date=new Date(iso);
 return Number.isFinite(date.getTime())?date.toISOString():null;
}
export function parseAirQuality(payload:unknown):Record<string,EnvironmentReading> {
 const data=(payload as {RealtimeCityAir?:{RESULT?:{CODE?:string};row?:Record<string,unknown>[]}})?.RealtimeCityAir;
 if(data?.RESULT?.CODE!=='INFO-000'||!Array.isArray(data.row))throw Error('미세먼지 응답 확인 필요');
 const result:Record<string,EnvironmentReading>={};
 for(const row of data.row){
  const value=numeric(row.PM,0,10000),observedAt=observationTime(row.MSRMT_DT),station=String(row.MSRSTN_NM??'');
  if(value!==null&&observedAt&&station)result[station]={value,observedAt,source:'서울시 '+station+' 대기측정소'};
 }
 return result;
}
export function parseUv(text:string):EnvironmentReading|null {
 // UVB is a radiation amount. UV-B (column 6) is the requested index.
 const readings=text.split(/\r?\n/).filter(line=>/^\s*\d{12}\s/.test(line)).map(line=>line.trim().split(/\s+/));
 const row=readings.filter(columns=>columns[1]==='108').sort((a,b)=>b[0].localeCompare(a[0]))[0];
 if(!row)return null;
 const value=numeric(row[5],0,100),observedAt=observationTime(row[0]);
 return value!==null&&observedAt?{value,observedAt,source:'기상청 서울 자외선 관측소(108) · 서울 공통 적용'}:null;
}
export function districtFor(f:Facility):string {
 const district=f.address.match(/서울(?:특별시|시)?\s+([가-힣]+구)(?=\s|$)/)?.[1]??f.district;
 return district.endsWith('구')?district:district+'구';
}
