import type {ReactNode} from 'react';

// Each sport has its own equipment silhouette; the adjacent text labels the icon.
const drawings:Record<string,ReactNode>={
 수영:<><circle cx="17" cy="5" r="2"/><path d="m4 12 5-5 6 4M9 7l-3-3M2 16q2-2 5 0t5 0 5 0 5 0M2 21q2-2 5 0t5 0 5 0 5 0"/></>,
 농구:<><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c8 1 5 11 12.8 12.8M18.4 5.6c-8 1-5 11-12.8 12.8"/></>,
 족구:<><path d="M3 4v17M21 4v17M3 6h18M3 13h18M7 6v7M12 6v7M17 6v7M3 9.5h18M6 19h7l-2-3"/><circle cx="17" cy="18" r="2.5"/></>,
 배드민턴:<><path d="m3 3 12 3 6 10-5 5-10-6ZM3 3l13 13M7 4l12 13M4 7l13 12M14 15l4-4"/><path d="M16 21a3.5 3.5 0 0 0 5-5"/></>,
 테니스:<><ellipse cx="14.5" cy="8" rx="5.5" ry="7" transform="rotate(35 14.5 8)"/><path d="m11 13-7 8M3 20l2 2M11 5l7 5M10 8l6 5M14 3l-4 8M17 5l-4 8"/></>,
 축구:<><circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.5 4.5h-5L8 11ZM12 8V3M16 11l4.5-2M14.5 15.5l3 4M9.5 15.5l-3 4M8 11 3.5 9"/></>,
 풋살:<><path d="M2 19V5h20v14M5 19V8h14v11M2 5l3 3M22 5l-3 3M2 19h5M17 19h5"/><circle cx="12" cy="18" r="3"/><path d="m11 17 2 2m-2 0 2-2"/></>,
 골프:<><path d="M14 15V3l7 3-7 3M5 18c0 2 3 3 7 3s7-1 7-3-3-3-7-3h-1"/><circle cx="5" cy="13" r="2"/></>,
 게이트볼:<><path d="M7 3v12M3 15h8v4H3ZM14 10V6h7v4"/><circle cx="17" cy="18" r="3"/></>,
 야구:<><circle cx="12" cy="12" r="9"/><path d="M6 5c6 3 6 11 0 14M18 5c-6 3-6 11 0 14M7 8l3-1M8 12h3M7 16l3 1M14 7l3 1M13 12h3M14 17l3-1"/></>,
 배구:<><circle cx="12" cy="12" r="9"/><path d="m12 12 8-4M12 12l-1 9M12 12 4 7M8 4c4 0 7 2 9 5M4 11c1 4 3 6 7 7M15 19c3-2 5-5 4-10"/></>,
 스케이트:<><path d="M5 3h7v7l7 3c2 1 2 4-1 4H5ZM8 17v4M17 17v4M3 21h17l2-2M9 7h3M9 10h3"/></>,
};

export default function SportIcon({sport,size=18}:{sport:string;size?:number}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" data-sport={sport}>{drawings[sport]??<circle cx="12" cy="12" r="8"/>}</svg>;
}
