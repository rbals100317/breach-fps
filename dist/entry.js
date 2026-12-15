// Load only the active scene. In particular the classic renderer must not
// claim a WebGL context before the large-map software path can start.
async function openBreach(){
  const mode=new URLSearchParams(location.search).get('mode');
  const requested=(!mode&&!location.hash&&location.protocol==='file:')||mode==='frontline'||location.hash==='#frontline';
  const gpu=requested?null:document.getElementById('game').getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
  if(requested||(!gpu&&!mode&&!location.hash)){
    const front=await import('./front.js');
    return front.openFront();
  }
  if(!gpu)throw Error('WebGL');
  return import('./game.js');
}

openBreach().catch(error=>{
  console.error(error);
  document.getElementById('front').hidden=true;
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('error').classList.remove('hidden');
  document.getElementById('errorText').textContent=String(error).includes('WebGL')?
    '기존 모드에는 WebGL이 필요합니다. 브라우저의 그래픽 가속을 켜거나 소프트웨어 3D를 지원하는 대형 점령전을 선택하세요.':
    '게임 파일을 읽지 못했어요. 새로고침 후 다시 시도해 주세요.';
});
