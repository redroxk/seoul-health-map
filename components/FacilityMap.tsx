'use client';
import {useEffect,useRef,useState} from 'react';
import type * as Leaflet from 'leaflet';
import {Plus,Minus,LocateFixed} from 'lucide-react';
import type {Point,Result} from '../lib/model';
const SEOUL:Leaflet.LatLngTuple=[37.5665,126.978];
export default function FacilityMap({results,origin,onSelect,selected,tileUrl}:{results:Result[];origin:Point|null;onSelect:(r:Result)=>void;selected:string|null;tileUrl:string}){
 const element=useRef<HTMLDivElement>(null),map=useRef<Leaflet.Map|null>(null),layer=useRef<Leaflet.LayerGroup|null>(null),library=useRef<typeof Leaflet|null>(null);
 const selectRef=useRef(onSelect);selectRef.current=onSelect;
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;let observer:ResizeObserver|undefined;
  import('leaflet').then(L=>{if(!active||!element.current)return;library.current=L;
   const m=L.map(element.current,{zoomControl:false,scrollWheelZoom:true,minZoom:5,maxZoom:19}).setView(SEOUL,11);map.current=m;
   L.tileLayer(tileUrl,{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'}).on('tileerror',()=>{if(active)setFailed(true)}).addTo(m);
   layer.current=L.layerGroup().addTo(m);observer=new ResizeObserver(()=>m.invalidateSize());observer.observe(element.current);setReady(true);
  }).catch(()=>{if(active)setFailed(true)});
  return()=>{active=false;observer?.disconnect();map.current?.remove();map.current=null;layer.current=null;setReady(false)};
 },[tileUrl]);
 useEffect(()=>{const L=library.current,m=map.current,markers=layer.current;if(!ready||!L||!m||!markers)return;markers.clearLayers();const bounds=L.latLngBounds([]);
  results.slice(0,100).forEach((r,i)=>{const p=r.facility.point;if(!p)return;
   const marker=L.marker([p.lat,p.lng],{icon:L.divIcon({className:`facility-pin ${r.status} ${selected===r.facility.id?'selected':''}`,html:String(i+1),iconSize:[32,32],iconAnchor:[16,16]}),title:r.facility.name,alt:r.facility.name,keyboard:true}).addTo(markers);
   marker.on('click',()=>selectRef.current(r));const label=document.createElement('span');label.textContent=r.facility.name;marker.bindTooltip(label);bounds.extend([p.lat,p.lng]);
  });
  if(origin){L.circleMarker([origin.lat,origin.lng],{radius:8,color:'#fff',weight:3,fillColor:'#176cce',fillOpacity:1}).bindTooltip('선택한 출발 위치').addTo(markers);bounds.extend([origin.lat,origin.lng]);}
  if(bounds.isValid()){if(results.some(r=>r.facility.point))m.fitBounds(bounds,{paddingTopLeft:[50,110],paddingBottomRight:[50,80],maxZoom:15,animate:false});else if(origin)m.setView([origin.lat,origin.lng],15,{animate:false});}
 },[results,origin,ready]);
 useEffect(()=>{const p=results.find(r=>r.facility.id===selected)?.facility.point;if(p)map.current?.panTo([p.lat,p.lng]);},[selected,results]);
 return <section className="map-canvas" aria-label="OpenStreetMap 시설 지도"><div ref={element} className="osm-map"/>{!ready&&<p className="map-loading">OpenStreetMap 지도를 불러오는 중…</p>}
 <div className="map-tools"><button aria-label="지도 확대" onClick={()=>map.current?.zoomIn()}><Plus size={19}/></button><button aria-label="지도 축소" onClick={()=>map.current?.zoomOut()}><Minus size={19}/></button><button aria-label="서울 전체 보기" onClick={()=>map.current?.setView(SEOUL,11)}><LocateFixed size={19}/></button></div>
 {failed&&<div className="map-disclaimer" role="status">배경지도 일부를 불러오지 못했습니다. 시설 목록은 계속 이용할 수 있습니다.</div>}
 </section>
}
