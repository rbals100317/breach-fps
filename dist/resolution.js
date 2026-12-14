// Optional 60 Hz target for the 3D world only. The first-person layer and
// UI keep the selected display resolution. Avoid allocation churn by using
// four discrete sizes, a warm-up, a dwell period and a longer recovery window.
export function adaptiveResolution(){
 const tiers=[1,.9,.8,.7];
 let index=0,dwell,span,count,late,fast,slow;
 function restart(wait){
  dwell=wait;span=count=late=fast=slow=0;
 }
 function reset(){
  index=0;restart(1.2);
 }
 function sample(dt,playing){
  if(!playing||!(dt>0)||dt>.18){
   restart(.65);return tiers[index];
  }
  if(dwell>0){dwell-=dt;return tiers[index];}
  span+=dt;count++;
  if(dt>1/51)late++;
  if(span>=.78&&count>=7){
   const average=span/count;
   const overloaded=late>count*.27||average>1/51;
   const recovered=late<=count*.05&&average<=1/57;
   slow=overloaded?slow+1:0;fast=recovered?fast+1:0;
   const drop=slow>=2||late>count*.64&&average>1/37;
   if(drop&&index<tiers.length-1){
    index++;restart(1.43);
   }else if(fast>=6&&index>0){
    index--;restart(2.12);
   }
   span=count=late=0;
  }
  return tiers[index];
 }
 reset();return {reset,sample,get scale(){return tiers[index];}};
}
