import locations from '../data/facility-locations.json';
import {inSeoul} from './geo';
import type {Facility} from './model';
const compact=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'');
const byId=new Map(locations.rows.map(row=>[row.id,row]));
export function withOfficialLocation(f:Facility):Facility{
 if(f.point)return f;const row=byId.get(f.id);
 // Stable ID alone is insufficient when a facility moved or was renamed.
 if(!row||compact(row.address)!==compact(f.address)||compact(row.name)!==compact(f.name))return f;
 const point={lat:row.lat,lng:row.lng};if(!inSeoul(point))return f;
 return {...f,point,quality:[...f.quality,`좌표: 서울시 생활체육포털 (${locations.retrievedAt.slice(0,10)} 확인)`]};
}
export const locationSource=locations.source;
