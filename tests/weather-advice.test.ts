import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherAdvice} from '../lib/weather-advice';
import {scenarioWeather} from '../lib/weather-scenarios';
const now=new Date('2026-11-24T12:00:00+09:00');
test('전체 시연 조건별 안내·중복 제거·정상 날씨 숨김',()=>{
 for(const [scenario,kind]of [['heat','heat'],['cold','cold'],['rain','rain'],['dust','dust'],['uv','uv']] as const){const w=scenarioWeather(scenario,now);assert.deepEqual(weatherAdvice([w,w],now),[kind]);}
 assert.deepEqual(weatherAdvice([null,scenarioWeather('clear',now)],now),[]);
});
test('동시 발생·눈·오래된 관측 처리',()=>{
 const w=scenarioWeather('heat',now);
 const combined={...w,pty:3,environment:{...w.environment!,pm10:{...w.environment!.pm10!,value:81},uv:{...w.environment!.uv!,value:8}}};
 assert.deepEqual(weatherAdvice([combined],now),['heat','snow','dust','uv']);
 const later=new Date(now.getTime()+10800001);
 assert.deepEqual(weatherAdvice([combined],later),[]);
});
