// Resolve only explicit public text. "연중무휴" alone does not imply 24 hours.
export function simpleHours(raw:string):string[]|null{
 const s=raw.replace(/\s/g,'').replace(/[–〜～]/g,'~');
 if(/^(휴관|휴무|미운영|미개방)$/.test(s))return [];
 if(/^(24시간(?:개방|운영)?|상시(?:개방|운영)?|연중무휴\(상시\))$/.test(s))return ['00:00~24:00'];
 const clean=s.replace(/\(연중무휴\)$/,'');
 const parts=clean.split(/[;,]/);
 if(parts.length&&parts.every(x=>/^\d{1,2}:\d{2}~\d{1,2}:\d{2}$/.test(x)))return parts;
 return null;
}

export function publishedHours(raw:string,day:number,month:number,extra=''):string[]|null{
 let s=raw.replace(/\s/g,'').replace(/[–〜～]/g,'~');
 const simple=simpleHours(s);if(simple!==null)return simple;
 // Explicit month ranges, including ranges crossing New Year and joined API text.
 const ranges=[...s.matchAll(/(\d{1,2})월?~(?:다음해|익년)?(\d{1,2})월\/?(\d{1,2}:\d{2}~\d{1,2}:\d{2})/g)];
 if(ranges.length&&s.replace(/(\d{1,2})월?~(?:다음해|익년)?(\d{1,2})월\/?(\d{1,2}:\d{2}~\d{1,2}:\d{2})/g,'').replace(/[,;/]/g,'')===''){
  const match=ranges.filter(m=>{const a=+m[1],b=+m[2];return a>=1&&a<=12&&b>=1&&b<=12&&(a<=b?month>=a&&month<=b:month>=a||month<=b)});
  return match.length===1?[match[0][3]]:null;
 }
 if(/^(동절기|하절기)/.test(s)){
  const e=extra.replace(/\s/g,'');const winter=/동절기[:：]?(\d+)월~(?:다음해|익년)?(\d+)월/.exec(e),summer=/하절기[:：]?(\d+)월~(\d+)월/.exec(e);
  if(!winter||!summer)return null;
  const expanded=s.replace(/(동절기|하절기)/g,k=>{const m=k==='동절기'?winter:summer;return `${m[1]}월~${m[2]}월/`});
  return publishedHours(expanded,day,month);
 }
 // Holiday caveats remain visible; do not confuse them with ordinary Sundays.
 s=s.replace(/(?:및)?공휴일/g,'').replace(/공휴일휴관/g,'');
 const label=day===0?'일':day===6?'토':'평일';
 if(day===0||day===6){
  const clauses=s.split(/[,/]/).filter(Boolean);
  const matches=clauses.filter(c=>c.startsWith(label+'요일')||c.startsWith(label)&&!c.startsWith('일몰')||c.startsWith('주말'));
  if(matches.length===1)return simpleHours(matches[0].replace(/^(?:토요일|일요일|토|일|주말)(?:및)?/,''));
 }
 // A shared time plus a clear Sunday closure, e.g. 06:00~23:00, 일요일 및 공휴일 휴관.
 const shared=/^(\d{1,2}:\d{2}~\d{1,2}:\d{2})[,/]일요일(?:및)?(?:휴관|휴무)$/.exec(s);
 if(shared)return day===0?[]:[shared[1]];
 const common=/^(?:평일|주말)?(\d{1,2}:\d{2}~\d{1,2}:\d{2})(?:\/(?:휴관|휴무))?$/.exec(s);
 return common?[common[1]]:null;
}
