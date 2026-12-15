import {validReplay} from './rewind.js';

// BRCH v1. Six little-endian uint32s, UTF-8 metadata, then interleaved
// uint16 frames. CRC-32 is an accidental corruption check, not a signature.
const fileMagic=0x48435242,headerBytes=24,maxMeta=4*1024*1024;
export const replayFileLimit=16*1024*1024;
const fileLUT=Uint32Array.from({length:256},(_,value)=>{
 for(let j=0;j<8;j++)value=(value&1)?0xedb88320^(value>>>1):value>>>1;
 return value;
});
export function replayCRC(bytes){
 let result=0xffffffff;
 for(let i=0;i<bytes.length;i++)result=fileLUT[(result^bytes[i])&255]^(result>>>8);
 return ~result>>>0;
}

export function writeTape(tape){
 if(!validReplay(tape))throw Error('Invalid replay');
 const {version,stamp,map,mode,names,events,duration,frames}=tape;
 const info=new TextEncoder().encode(JSON.stringify({version,stamp,map,mode,names,events,duration}));
 const start=headerBytes+info.length,size=start+frames.byteLength;
 if(size>replayFileLimit||info.length>maxMeta)throw Error('Size limit');
 const buffer=new ArrayBuffer(size),view=new DataView(buffer),out=new Uint8Array(buffer);
 view.setUint32(0,fileMagic,true);view.setUint32(4,1,true);
 view.setUint32(8,info.length,true);view.setUint32(12,frames.length,true);
 out.set(info,headerBytes);
 for(let i=0;i<frames.length;i++)view.setUint16(start+2*i,frames[i],true);
 view.setUint32(16,replayCRC(out.subarray(headerBytes)),true);
 return buffer;
}
export function readTape(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<headerBytes||buffer.byteLength>replayFileLimit)return null;
 const view=new DataView(buffer),bytes=new Uint8Array(buffer);
 if(view.getUint32(0,true)!==fileMagic||view.getUint32(4,true)!==1||view.getUint32(20,true)!==0)return null;
 const length=view.getUint32(8,true),n=view.getUint32(12,true),start=headerBytes+length;
 if(length<2||length>maxMeta||n<66||start+2*n!==buffer.byteLength||
   replayCRC(bytes.subarray(headerBytes))!==view.getUint32(16,true))return null;
 try{
  const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(headerBytes,start));
  const {version,stamp,map,mode,names,events,duration}=JSON.parse(source);
  if(!Array.isArray(events)||events.length>24000||typeof map!=='string')return null;
  const frames=new Uint16Array(n);
  for(let i=0;i<n;i++)frames[i]=view.getUint16(start+2*i,true);
  const tape={version,stamp,map,mode,names,events,duration,frames};
  return validReplay(tape)&&validFileFrames(tape)?tape:null;
 }catch{return null;}
}
function validFileFrames({names,frames,events,mode}){
 if(!names.every(s=>/^[A-Z0-9 -]{1,16}$/.test(s)))return false;
 const width=10+7*names.length;
 let start=0,near=0,cores=0;
 for(const e of events){
  if(e.t!==start){start=e.t;near=0;}
  if(++near>256||Math.abs(e.x)>64||Math.abs(e.z)>64)return false;
  if(e.value!==undefined&&(!Number.isFinite(e.value)||Math.abs(e.value)>10000))return false;
  if((e.kind==='glass'||e.kind==='crack')&&(Math.abs(e.u)>2||Math.abs(e.v)>2))return false;
  if(e.kind==='core'&&++cores>1500)return false;
  if((e.kind==='deny'||e.kind==='bank')&&e.a<0)return false;
 }
 for(let i=0;i<frames.length;i+=width){
  if(frames[i+2]>100||frames[i+3]>100||frames[i+4]>13||
   mode==='tactical'&&(frames[i+6]>4||frames[i+9]>10)||mode==='relay'&&frames[i+7]>3)return false;
  for(let j=i+10;j<i+width;j+=7){
   if(Math.abs(frames[j]-32768)>16384||Math.abs(frames[j+1]-32768)>16384||
    Math.abs(frames[j+2]-32768)>8192||frames[j+4]>100||frames[j+6]>22)return false;
  }
 }
 return true;
}
