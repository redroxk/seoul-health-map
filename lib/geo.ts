import boundary from '../data/seoul-boundary.json';
import type {Point,Facility} from './model';
export const districts=boundary.features;
function ringContains(p:Point,ring:number[][]){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if(((yi>p.lat)!==(yj>p.lat))&&(p.lng<(xj-xi)*(p.lat-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
export function inSeoul(p:Point){return districts.some(f=>{const rings=f.geometry.coordinates as number[][][];return ringContains(p,rings[0])&&!rings.slice(1).some(r=>ringContains(p,r));});}
export function inDistrict(p:Point,name:string){return districts.some(f=>f.properties.name===name&&ringContains(p,(f.geometry.coordinates as number[][][])[0]));}
export function nearSeoulBoundary(p:Point){
 return districts.some(f=>(f.geometry.coordinates as number[][][]).some(ring=>ring.some((b,i)=>{
  if(!i)return false;const a=ring[i-1],x=(a[0]-p.lng)*88000,y=(a[1]-p.lat)*111000,dx=(b[0]-a[0])*88000,dy=(b[1]-a[1])*111000;
  const length=dx*dx+dy*dy;if(!length)return false;
  const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/length));return Math.hypot(x+t*dx,y+t*dy)<=300;
 })));
}
// The simplified map boundary is not more authoritative than matched municipal records.
export function facilityInSeoul(f:Facility){return !!f.point&&(inSeoul(f.point)||(f.officialBoundaryVerified===true&&f.address.startsWith('서울')&&nearSeoulBoundary(f.point)));}
// KMA DFS Lambert conformal conic projection, 5 km grid (official sample constants).
export function toGrid(p:Point){const rad=Math.PI/180,re=6371.00877/5,slat1=30*rad,slat2=60*rad;let sn=Math.log(Math.cos(slat1)/Math.cos(slat2))/Math.log(Math.tan(Math.PI/4+slat2/2)/Math.tan(Math.PI/4+slat1/2));const sf=Math.pow(Math.tan(Math.PI/4+slat1/2),sn)*Math.cos(slat1)/sn;const ro=re*sf/Math.pow(Math.tan(Math.PI/4+38*rad/2),sn);const ra=re*sf/Math.pow(Math.tan(Math.PI/4+p.lat*rad/2),sn);let theta=p.lng*rad-126*rad;if(theta>Math.PI)theta-=2*Math.PI;if(theta< -Math.PI)theta+=2*Math.PI;theta*=sn;return {nx:Math.floor(ra*Math.sin(theta)+43+.5),ny:Math.floor(ro-ra*Math.cos(theta)+136+.5)};}
