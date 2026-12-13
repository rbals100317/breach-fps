import fs from 'node:fs';
import assert from 'node:assert/strict';

// Export a short camera-space loop from the real gallery, without a second
// renderer, prerecorded poses or debug state in the game. Each frame is
// copied during the same turn as its WebGL draw.
export async function captureReel(page,fire=false){
 const output=fire?'frames/flair':'frames/sequence';
 fs.mkdirSync(output,{recursive:true});
 await page.select('#armSpeed','1');
 let frame=0;
 for(const [action,count] of fire?[['armFire',43]]:[['armWalk',115],['armInspect',89]]){
  await page.click('#'+action);
  for(let j=0;j<count;j+=8){
   const frames=await page.evaluate(amount=>{
    const source=document.getElementById('game'),view=document.getElementById('turntable');
    const area=view.getBoundingClientRect();
    const scale=source.width/innerWidth;
    const buffer=document.createElement('canvas');
    buffer.width=896;buffer.height=448;
    const ctx=buffer.getContext('2d',{alpha:false});
    const width=Math.min(area.width,area.height*2)-5,height=width/2;
    const x=(area.left+(area.width-width)/2)*scale,y=(area.top+(area.height-height)/2)*scale;
    const files=[];
    for(let i=0;i<amount;i++){
     window.stepGame(1,40);
     ctx.drawImage(source,x,y,width*scale,height*scale,0,0,896,448);
     files.push(buffer.toDataURL('image/jpeg',.94).split(',')[1]);
    }
    return files;
   },Math.min(8,count-j));
   for(const data of frames){
    const file=Buffer.from(data,'base64');
    assert.ok(file.length>6500,'blank studio frame at '+frame);
    fs.writeFileSync(output+'/'+String(frame++).padStart(4,'0')+'.jpg',file);
   }
  }
 }
 assert.equal(frame,fire?43:204);
 console.log('Captured gallery frames',frame);
}
