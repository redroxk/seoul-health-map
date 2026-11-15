import {writeFileSync} from 'node:fs';
import {officialSnapshot} from '../lib/official';import {snapshot} from '../lib/data';
const all=officialSnapshot.facilities.filter(f=>f.address.startsWith('서울')),ids=new Set(snapshot.map(f=>f.id));
const csv=all.filter(f=>ids.has(f.id));const count=(fs:typeof all)=>({total:fs.length,located:fs.filter(f=>f.point).length,missing:fs.filter(f=>!f.point).length});
const report={generatedAt:new Date().toISOString(),all:count(all),csv:count(csv),unresolved:all.filter(f=>!f.point).map(f=>({id:f.id,name:f.name,address:f.address,inCsv:ids.has(f.id)}))};
writeFileSync('reports/geocoding-unresolved.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({all:report.all,csv:report.csv}));
