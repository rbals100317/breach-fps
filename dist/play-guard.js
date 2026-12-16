// Running sessions own the unsaved progress. The lobby and finished rounds
// never capture shortcuts or ask to confirm navigation.
const playLockedCodes=['KeyW','KeyR','KeyT','KeyA','KeyS','KeyD'];
export function skipPlayShortcut(e,playing,hint){
  if(e.code==='ControlLeft'||e.code==='ControlRight'){
    if(playing&&!e.repeat)hint?.();
    return true;
  }
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey)return false;
  if(playing&&(e.ctrlKey||e.metaKey)&&!e.altKey&&playLockedCodes.includes(e.code)){
    // Some combinations never reach the page outside fullscreen.
    if(e.cancelable)e.preventDefault();
  }
  return true;
}

export function createPlayGuard(win=window,doc=document){
  let active=false,playing=false,locking=false,declined=false,generation=0;
  function warn(e){
    if(!active)return;
    e.preventDefault();
    e.returnValue=true;
  }
  function releaseKeys(){
    if(!locking)return;
    locking=false;generation++;
    try{win.navigator.keyboard.unlock();}catch{}
  }
  function sync(){
    if(!doc.fullscreenElement)declined=false;
    const kb=win.navigator?.keyboard;
    if(!playing||!doc.fullscreenElement||doc.hidden||!kb?.lock||!kb.unlock){
      releaseKeys();return;
    }
    if(locking||declined)return;
    // The user entered fullscreen. Never capture Escape, Tab or system keys.
    const token=++generation;
    locking=true;
    function rejected(){
      if(generation===token){locking=false;declined=true;}
    }
    try{
      Promise.resolve(kb.lock(playLockedCodes)).then(()=>{
        // A permission request might complete after a pause or the end of play.
        if(generation!==token&&!locking)try{kb.unlock();}catch{}
      },rejected);
    }catch{rejected();}
  }
  function set(open,controls=open){
    playing=!!(open&&controls);
    if(active!==!!open){
      active=!!open;
      if(active){
        win.addEventListener('beforeunload',warn);
        doc.addEventListener('fullscreenchange',sync);
        doc.addEventListener('visibilitychange',sync);
      }else{
        win.removeEventListener('beforeunload',warn);
        doc.removeEventListener('fullscreenchange',sync);
        doc.removeEventListener('visibilitychange',sync);
      }
    }
    sync();
  }
  return {set};
}
