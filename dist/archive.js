import {validReplay} from './rewind.js';

// Reuse the timestamp in the 12-entry score history. Large typed arrays
// stay out of localStorage. A blocked or full database costs no game data
// in RAM for the latest match. Only completed games reach this store.
export function makeReplayArchive(factory=()=>globalThis.indexedDB){
 let recent=null;
 function run(action,mode){
  return new Promise(resolve=>{
   let req,done=false,db,answer=null;
   const timer=setTimeout(()=>complete(null),4000);
   function complete(value){
    db?.close();
    if(done)return;
    done=true;clearTimeout(timer);resolve(value);
   }
   try{req=factory().open('breach-rewind',1);}catch{complete(null);return;}
   req.onblocked=req.onerror=()=>complete(null);
   req.onupgradeneeded=()=>{
    if(done){req.transaction.abort();return;}
    req.result.createObjectStore('matches',{keyPath:'stamp'});
   };
   req.onsuccess=()=>{
    db=req.result;
    if(done){db.close();return;}
    db.onversionchange=()=>db.close();
    try{
     const tx=db.transaction('matches',mode);
     tx.onabort=tx.onerror=()=>complete(null);
     tx.oncomplete=()=>complete(answer);
     action(tx.objectStore('matches'),value=>{answer=value;});
    }catch{complete(null);}
   };
  });
 }
 function save(tape){
  if(!validReplay(tape))return Promise.resolve(false);
  recent=tape;
  return run((table,set)=>{
   table.put(tape);
   const keys=table.getAllKeys();
   keys.onsuccess=()=>{
    for(const k of keys.result.slice(0,-12))table.delete(k);
    set(true);
   };
  },'readwrite');
 }
 async function find(row){
  if(recent&&recent.stamp===row.stamp)return validReplay(recent,row)?recent:null;
  if(!row.hasReplay)return null;
  const tape=await run((table,set)=>{
   const q=table.get(row.stamp);q.onsuccess=()=>set(q.result);
  },'readonly');
  return validReplay(tape,row)?tape:null;
 }
 return {save,find};
}
