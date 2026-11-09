import {build} from 'esbuild';
import {readdir,readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
import path from 'node:path';
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const assets={};const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon'};
async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())await scan(p);else{const key='/'+path.relative('out',p).replaceAll('\\','/');assets[key]={body:(await readFile(p)).toString('base64'),type:types[path.extname(p)]||'application/octet-stream'};}}}
await scan('out');await mkdir('.sites-runtime',{recursive:true});
await writeFile('.sites-runtime/assets.json',JSON.stringify(assets));
await build({entryPoints:['server/worker.ts'],define:{__STATIC_ASSETS__:JSON.stringify(assets)},bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:'dist/server/index.js',minify:true});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
console.log(`Worker built with ${Object.keys(assets).length} Next.js static assets.`);
