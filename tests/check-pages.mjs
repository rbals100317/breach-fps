// Read-only post-deploy check of the public game, including the offline bundle.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as pause} from 'node:timers/promises';
const origin=new URL(process.argv[2]||'http://127.0.0.1:4173/');
if(!origin.pathname.endsWith('/'))origin.pathname+='/';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const assets=fs.readdirSync(root,{recursive:true}).filter(f=>fs.statSync(path.join(root,f)).isFile());
const revision=process.env.GITHUB_SHA?.slice(0,12)||'local';
async function check(asset,attempt){
 const loc=new URL(asset==='index.html'?'':asset,origin);
 if(attempt>0)loc.searchParams.set('build',revision+'-'+attempt);
 const res=await fetch(loc,{signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw new Error(asset+' HTTP '+res.status);
 if(asset.endsWith('.js')&&!/javascript|ecmascript/.test(res.headers.get('content-type')||'')){
  throw new Error(asset+' is not served as JavaScript');
 }
 const published=Buffer.from(await res.arrayBuffer());
 if(!published.equals(fs.readFileSync(path.join(root,asset))))throw new Error(asset+' content differs');
}
let pending=assets;
for(let attempt=0;attempt<7&&pending.length;attempt++){
 if(attempt)await pause(attempt*2200);
 const results=await Promise.allSettled(pending.map(name=>check(name,attempt)));
 for(const r of results)if(r.status==='rejected')console.log(r.reason.message);
 pending=pending.filter((_,i)=>results[i].status==='rejected');
}
if(pending.length)throw new Error('Pages did not publish '+pending.join(', '));
console.log('Verified public files',assets.length,revision,origin.href);
