import {withOfficialLocation} from './locations';
import config from '../config/seoul-api.json';
import official from '../data/official-snapshot.json';
import overrides from '../data/facility-overrides.json';
import {normalizeId,sportsFor,joinIndoor,snapshot} from './data';
import {officialSchedule,applyOverrides,type Override} from './operations';
import type {Facility} from './model';
export function normalizeOfficial(row:Record<string,unknown>,checkedAt:string):Facility{const fields=config.fields as Record<string,string>;const get=(key:string)=>{const s=String(row[fields[key]]??'').trim();return s==='null'?'':s};if(!get('id')||!get('name')||!get('address'))throw new Error('시설 필수 필드 누락');return withOfficialLocation(applyOverrides({id:normalizeId(get('id')),name:get('name'),address:get('address'),district:get('district'),type:get('type'),sports:sportsFor(get('type')),point:null,space:'unknown',sportSpaces:{},schedule:officialSchedule(get('hours'),get('weekend'),get('holiday')),hoursRaw:`평일: ${get('hours')||'미제공'}\n주말: ${get('weekend')||'미제공'}\n공휴일·추가정보: ${get('holiday')||'미제공'}\n운영상태: ${get('operation')||'미제공'}`,fee:get('fee')||null,phone:get('phone')||null,url:/^https?:\/\//.test(get('url'))?get('url'):null,photo:null,photoSource:null,source:'서울시 공공체육시설 · OA-21779',checkedAt,quality:['공개 운영시간 기준 · 예약·임시휴관·공휴일·일반인 개방 여부 별도 확인']},overrides as Override[]));}
export const officialSnapshot=joinIndoor(official.rows.map(row=>normalizeOfficial(row,official.retrievedAt)),snapshot,true);
export const snapshotTime=official.retrievedAt;
