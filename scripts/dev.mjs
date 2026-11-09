import {spawn} from 'node:child_process';
try{process.loadEnvFile('.env.local')}catch{}
const api=spawn(process.execPath,['--import','tsx','scripts/local-api.ts'],{stdio:'inherit',env:process.env});
const web=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','-H','127.0.0.1'],{stdio:'inherit',env:process.env});
const stop=()=>{api.kill();web.kill();};process.on('SIGINT',stop);process.on('SIGTERM',stop);web.on('exit',()=>{api.kill()});
