import {parseWeather} from './weather';
import type {Weather} from './model';

export const weatherScenarios = {
 clear: {label:'맑음',temperature:25,humidity:50,windSpeed:2,pty:0,rain:0},
 heat: {label:'고온',temperature:36,humidity:70,windSpeed:2,pty:0,rain:0},
 rain: {label:'강수',temperature:20,humidity:90,windSpeed:3,pty:1,rain:2},
 cold: {label:'한파',temperature:-18,humidity:50,windSpeed:5,pty:0,rain:0},
 dust: {label:'미세먼지',temperature:25,humidity:50,windSpeed:2,pty:0,rain:0},
 uv: {label:'강한 자외선',temperature:25,humidity:50,windSpeed:2,pty:0,rain:0},
} as const;
export type WeatherScenario=keyof typeof weatherScenarios;
export function isWeatherScenario(value:unknown):value is WeatherScenario {
 return typeof value==='string'&&Object.hasOwn(weatherScenarios,value);
}
export function scenarioWeather(scenario:WeatherScenario,now=new Date()):Weather {
 const values=weatherScenarios[scenario];
 const local=new Date(now.getTime()+9*3600000).toISOString();
 const baseDate=local.slice(0,10).replaceAll('-','');
 const baseTime=local.slice(11,16).replace(':','');
 const observations={T1H:values.temperature,REH:values.humidity,WSD:values.windSpeed,PTY:values.pty,RN1:values.rain};
 const weather=parseWeather({response:{header:{resultCode:'00'},body:{items:{item:Object.entries(observations).map(([category,obsrValue])=>({category,obsrValue,baseDate,baseTime}))}}}},now);
 const observedAt=now.toISOString();
 const environment={pm10:{value:scenario==='dust'?100:30,observedAt,source:'시연 설정'},uv:{value:scenario==='uv'?9:3,observedAt,source:'시연 설정'}};
 return {...weather,environment,observedAt:now.toISOString(),synthetic:true,formula:'시연 설정 · '+values.label+' · '+weather.formula};
}
