import {ShieldCheck} from 'lucide-react';
import {adviceContent,weatherAdvice} from '../lib/weather-advice';
import type {Weather} from '../lib/model';

export default function WeatherAdvice({weathers,scope}:{weathers:(Weather|null)[];scope:'search'|'facility'|'demo'}){
 const active=weatherAdvice(weathers,new Date());
 if(!active.length)return null;
 return <section className="weather-advice" aria-label="야외활동 주의사항">
  <div className="weather-advice-heading"><ShieldCheck size={19} aria-hidden="true"/><h3>야외활동 주의</h3></div>
  <p className="weather-advice-scope">{scope==='demo'?'시연 설정 날씨에 따른 건강 안내':scope==='search'?'검색된 시설 위치의 자료를 기준으로 안내합니다.':'이 시설 위치의 자료를 기준으로 안내합니다.'}</p>
  {active.map(kind=>{const advice=adviceContent[kind];return <article key={kind} className="weather-advice-item">
   <h4>{advice.title}</h4><p>{advice.summary}</p>
   <details><summary>자세히 보기<span className="sr-only"> · {advice.title}</span></summary>
    <p>{advice.detail}</p>
    <a href={advice.url} target="_blank" rel="noreferrer">{advice.source}</a>
    {kind==='rain'&&<p className="weather-advice-footnote">일반 강수 시 운동 안내와 호우 시 행동요령을 함께 제공합니다.</p>}
   </details>
  </article>})}
 </section>;
}
