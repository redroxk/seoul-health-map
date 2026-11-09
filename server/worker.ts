import {api,type Env} from './api';
declare const __STATIC_ASSETS__:Record<string,{body:string;type:string}>;
const assets=__STATIC_ASSETS__;
export default {async fetch(request:Request,env:Env){const path=new URL(request.url).pathname;if(path.startsWith('/api/'))return api(request,env);const asset=(assets as Record<string,{body:string;type:string}>)[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});const bytes=Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0));return new Response(bytes,{headers:{'Content-Type':asset.type,'Cache-Control':path.startsWith('/_next/')?'public,max-age=31536000,immutable':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});}};
