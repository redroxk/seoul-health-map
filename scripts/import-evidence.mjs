import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
const raw=await readFile('../../work/seoul-sheet-data.json','utf8');
// Parse the official legacy object response as data; never evaluate remote code.
const quoted=raw.replace(/"(?:\\.|[^"\\])*"|([A-Za-z_$][\w$]*)\s*:/g,(match,key)=>key?JSON.stringify(key)+':':match);
let clean='',inside=false,escaped=false;
for(let i=0;i<quoted.length;i++){const c=quoted[i];if(inside){if(escaped){clean+=c;escaped=false;}else if(c==='\\'){clean+=c;escaped=true;}else if(c==='"'){clean+=c;inside=false;}else clean+=c.charCodeAt(0)<32?JSON.stringify(c).slice(1,-1):c;}else{if(c==='"')inside=true;if(c===','&&/^[\s]*[\]}]/.test(quoted.slice(i+1)))continue;clean+=c;}}
let sheet;try{sheet=JSON.parse(clean.trim())}catch(e){console.error(String(e).slice(0,200));process.exit(1)}
if(sheet.result!=='ok'||sheet.list.length!==sheet.page.totalCount)throw new Error('Incomplete official snapshot');
const sample=JSON.parse(await readFile('../../work/seoul-sample.json','utf8'));
await mkdir('data/evidence',{recursive:true});
await writeFile('data/evidence/seoul-sample.json',JSON.stringify(sample,null,2));
await writeFile('data/official-snapshot.json',JSON.stringify({retrievedAt:(await stat('../../work/seoul-sheet-data.json')).mtime.toISOString(),source:'서울 열린데이터광장 Sheet · OA-21779',responseCount:sheet.page.totalCount,rows:sheet.list},null,2));
console.log('Official snapshot:',sheet.list.length,'rows; API sample:',sample.facilities.row.length);
