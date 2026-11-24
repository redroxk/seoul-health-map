import type {Weather} from './model';
import {readingIsCurrent} from './environment';
import {precipitation} from './weather';
import rules from '../config/rules.json';

export const adviceContent={
 heat:{title:'더위에 주의하세요',summary:'어르신·어린이·만성질환자는 야외운동을 줄이고 시원한 곳에서 쉬세요.',detail:'물을 자주 마시고 충분히 휴식하세요. 수분 섭취를 제한받는 분은 담당 의사의 지침을 따르세요.',source:'질병관리청 · 온열질환 예방 매뉴얼',url:'https://www.kdca.go.kr/bbs/kdca/263/305240/download.do'},
 cold:{title:'추위에 주의하세요',summary:'어르신·어린이는 야외운동을 줄이고 따뜻한 실내에서 가볍게 움직이세요.',detail:'외출할 때는 모자·장갑·목도리로 보온하세요. 몸이 계속 떨리면 즉시 따뜻한 실내로 이동하세요.',source:'질병관리청 · 겨울철 한파대비 건강수칙',url:'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=2048'},
 rain:{title:'비 오는 날 야외활동에 주의하세요',summary:'야외운동을 미루고, 이동할 때는 젖고 미끄러운 바닥에 주의하세요.',detail:'비가 많이 오면 외출을 자제하고 하천 주변과 침수된 길을 피하세요. 보호자는 어르신의 안전과 안부를 확인해주세요.',source:'행정안전부 · 호우 행동요령',url:'https://safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=heavyRain&menuSn=4'},
 snow:{title:'눈길·빙판길 낙상에 주의하세요',summary:'어르신은 눈길과 미끄러운 길의 이동을 줄이고, 계단 이용에 주의하세요.',detail:'장갑을 착용하고 손을 주머니에서 빼고 이동하세요. 빙판길과 경사지거나 불규칙한 지면을 피해 가급적 평지를 이용하세요.',source:'질병관리청 · 한파와 낙상 예방',url:'https://health.kdca.go.kr/healthhazard/clmtInfo/heatWaveInfo?subtab=cldHeat&tab=cold'},
 dust:{title:'미세먼지에 주의하세요',summary:'어르신·어린이·호흡기질환자는 야외운동과 도로변 활동을 줄이세요.',detail:'외출 시 식약처 인증 보건용 마스크를 착용하세요. 폐기능 질환이 있는 분은 마스크 사용을 의사와 상의하세요.',source:'에어코리아 · 고농도 미세먼지 대응요령',url:'https://m.airkorea.or.kr/info/behavior'},
 uv:{title:'강한 햇볕에 주의하세요',summary:'특히 오전 10시~오후 3시에는 야외활동을 줄이고 실내나 그늘에 머무세요.',detail:'외출할 때는 모자·긴소매·선글라스와 자외선 차단제를 사용하세요.',source:'기상청 · 자외선지수 대응요령',url:'https://www.weather.go.kr/w/forecast/life/index-info.do'},
} as const;
export type AdviceKind=keyof typeof adviceContent;
export function weatherAdvice(weathers:(Weather|null)[],now:Date):AdviceKind[]{
 const active=new Set<AdviceKind>();
 for(const weather of weathers){
  if(!weather)continue;
  const age=now.getTime()-Date.parse(weather.observedAt);
  if(!weather.unavailable&&Number.isFinite(age)&&age>=-60000&&age<=rules.maxWeatherAgeMs){
   const temperature=weather.thermalBasis==='air'?weather.temperature:weather.apparent;
   if(temperature!==null&&temperature>=rules.heatThreshold)active.add('heat');
   if(temperature!==null&&temperature<=rules.coldThreshold)active.add('cold');
   if(precipitation(weather))active.add([2,3,6,7].includes(weather.pty??0)?'snow':'rain');
  }
  if(readingIsCurrent(weather.environment?.pm10,now,rules.maxPm10AgeMs)&&weather.environment.pm10.value>=rules.pm10Threshold)active.add('dust');
  if(readingIsCurrent(weather.environment?.uv,now,rules.maxUvAgeMs)&&weather.environment.uv.value>=rules.uvThreshold)active.add('uv');
 }
 return (Object.keys(adviceContent) as AdviceKind[]).filter(kind=>active.has(kind));
}
