import locations from '../data/facility-locations.json';
import geocoded from '../data/geocoded-locations.json';
import {addressKey} from './address-key';
import {inSeoul,nearSeoulBoundary} from './geo';
import type {Facility} from './model';
const compact=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'');
const byId=new Map(locations.rows.map(row=>[row.id,row]));
type Located={id:string;name:string;address:string;lat:number;lng:number;source:string;verifiedAt:string};
const geocodedById=new Map((geocoded.rows as Located[]).map(row=>[row.id,row]));
export function sameBuildingPoint(address:string){
 const key=addressKey(address);if(!key)return null;
 const candidates=locations.rows.filter(row=>addressKey(row.address)===key&&inSeoul({lat:row.lat,lng:row.lng}));
 if(!candidates.length)return null;
 // Disagreeing coordinates (> approximately 100 m) require review, not an arbitrary winner.
 const first=candidates[0];if(candidates.some(p=>Math.hypot((p.lat-first.lat)*111000,(p.lng-first.lng)*88000)>100))return null;
 return {lat:first.lat,lng:first.lng};
}
export function withOfficialLocation(f:Facility):Facility{
 if(f.point)return f;const row=byId.get(f.id);
 // Stable ID alone is insufficient when a facility moved or was renamed.
 if(!row||compact(row.address)!==compact(f.address)||compact(row.name)!==compact(f.name)){
  const shared=sameBuildingPoint(f.address);
  if(shared)return {...f,point:shared,quality:[...f.quality,'좌표: 서울시 생활체육포털 · 도로명·건물번호 일치 · 건물 대표좌표 (시설 내 정확 위치와 차이)']};
  const found=geocodedById.get(f.id);
  if(found&&compact(found.name)===compact(f.name)&&compact(found.address)===compact(f.address)&&inSeoul(found))return {...f,point:{lat:found.lat,lng:found.lng},quality:[...f.quality,`좌표: ${found.source} · 주소 대표좌표 · ${found.verifiedAt.slice(0,10)} 확인`]};
  return f;
 }
 const point={lat:row.lat,lng:row.lng};if(!inSeoul(point)){if(!f.address.startsWith('서울')||!nearSeoulBoundary(point))return f;return {...f,point,officialBoundaryVerified:true,quality:[...f.quality,'좌표: 서울시 생활체육포털 ID·시설명·주소 일치 · 단순화 지도 경계 인접 시설은 공식 서울 주소 기준']};}
 return {...f,point,quality:[...f.quality,`좌표: 서울시 생활체육포털 (${locations.retrievedAt.slice(0,10)} 확인)`]};
}
export const locationSource=locations.source;
