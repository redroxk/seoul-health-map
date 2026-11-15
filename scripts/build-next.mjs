import {spawnSync} from 'node:child_process';
import path from 'node:path';
const env={...process.env};
if(process.platform==='win32')env.NODE_OPTIONS=[env.NODE_OPTIONS||'',`--require=${JSON.stringify(path.resolve('scripts/windows-build-fs.cjs'))}`].filter(Boolean).join(' ');
const result=spawnSync(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit',env});
if(result.error)throw result.error;
process.exit(result.status??1);
