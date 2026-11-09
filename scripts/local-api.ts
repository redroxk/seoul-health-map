import {createServer} from 'node:http';
import {api,type Env} from '../server/api';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const folder='work/local-cache';await mkdir(folder,{recursive:true});
const filename=(key:string)=>`${folder}/${createHash('sha256').update(key).digest('hex')}.json`;
const env:Env={...process.env,HEALTH_CACHE:{async get(key){try{const text=await readFile(filename(key),'utf8');return {text:async()=>text}}catch{return null}},async put(key,value){const f=filename(key);await writeFile(f+'.tmp',value);await rename(f+'.tmp',f);}}};
createServer(async(req,res)=>{const chunks:Buffer[]=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);const headers=new Headers();for(const [k,v]of Object.entries(req.headers)){if(v)headers.set(k,Array.isArray(v)?v.join(','):v)}const host=req.headers['x-forwarded-host']||req.headers.host;const request=new Request(`http://${host}${req.url}`,{method:req.method,headers,...(body.length?{body}:{} )});const response=await api(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}).listen(8787,'127.0.0.1',()=>console.log('API ready http://127.0.0.1:8787'));
