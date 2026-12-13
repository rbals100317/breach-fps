import fs from 'node:fs';
import assert from 'node:assert/strict';

// Export a short camera-space loop from the real gallery, without a second
// renderer, prerecorded poses or debug state in the game. Each frame is
// copied during the same turn as its WebGL draw.
export async function captureReel(page,fire=false,portrait=false){
 const output=portrait?'frames/portrait':fire?'frames/flair':'frames/sequence';
 fs.mkdirSync(output,{recursive:true});
 if(portrait){
  const {x,y,width,height}=await page.$eval('#turntable',el=>el.getBoundingClientRect().toJSON());
  await page.mouse.move(x+width*.63,y+height*.53);await page.mouse.down();
 }else await page.select('#armSpeed','1');
 let frame=0;
 for(const [action,count] of portrait?[[null,54]]:fire?[['armFire',43]]:[['armWalk',115],['armInspect',89]]){
  if(action)await page.click('#'+action);
  for(let j=0;j<count;j+=8){
   const frames=await page.evaluate(({amount,start,portrait})=>{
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
     if(portrait){
      const step=(i+start)/53,arc=138*(.5-.5*Math.cos(step*Math.PI));
      view.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:area.left+area.width*.63-arc,clientY:area.top+area.height*.53}));
     }
     window.stepGame(1,40);
     ctx.drawImage(source,x,y,width*scale,height*scale,0,0,896,448);
     files.push(buffer.toDataURL('image/jpeg',.94).split(',')[1]);
    }
    return files;
   },{amount:Math.min(8,count-j),start:j,portrait});
   for(const data of frames){
    const file=Buffer.from(data,'base64');
    assert.ok(file.length>6500,'blank studio frame at '+frame);
    fs.writeFileSync(output+'/'+String(frame++).padStart(4,'0')+'.jpg',file);
   }
  }
 }
 if(portrait)await page.mouse.up();
 assert.equal(frame,portrait?54:fire?43:204);
 console.log('Captured gallery frames',frame);
}
