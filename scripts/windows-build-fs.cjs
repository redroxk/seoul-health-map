// Windows can briefly return EPERM while parallel build workers create parent
// directories. Retry the same mkdir without changing permissions or paths.
if(process.platform==='win32'){
 const fs=require('node:fs');
 const original=fs.mkdir.bind(fs),originalPromise=fs.promises.mkdir.bind(fs.promises);
 fs.mkdir=function(...args){const callback=args.pop();let attempts=0;const run=()=>original(...args,(error,...values)=>{if(error?.code==='EPERM'&&attempts++<10)return setTimeout(run,100);callback(error,...values);});run();};
 fs.promises.mkdir=async function(...args){for(let attempt=0;;attempt++){try{return await originalPromise(...args)}catch(e){if(e.code!=='EPERM'||attempt>=10)throw e;await new Promise(r=>setTimeout(r,100));}}};
}
