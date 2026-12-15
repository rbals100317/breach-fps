import fs from 'node:fs';
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const source=read('./dist/vendor/three.module.js');
const exportMatch=source.match(/export\s*\{([^}]+)\};?\s*$/);
if(!exportMatch)throw new Error('Three.js export format is not supported');
const exports=exportMatch[1].split(',').map(item=>{const parts=item.trim().split(/\s+as\s+/);return parts.length===2?parts[1]+':'+parts[0]:parts[0];}).join(',');
const three='const THREE=(()=>{'+source.slice(0,exportMatch.index)+'\nreturn {'+exports+'};})();';
const bundle=['maps','relay','cache','beacons','station','navigation','utility','ai','blades','core','feedback','stride','footfalls','acoustic','foley','sound','hands','effects','aftermath','flair','casings','motion','landmarks','districts','props','orbit','visibility','terrain','imprints','scars','environment','textiles','gloves','palm','locomotion','inlays','awakening','crests','halo','skins','finish','sculpt','patina','relief','actors','posters','crew','armory','observer','record','practice','court','range','cartography','trials','track','tour','resolution','rewind','archive','cinema','atlas','tape-file','moments','chart','review','sideline','front-structures','front-sight','front-shadows','saltwind','front-match','front-bursts','front-ruins','front-coast','front-motion','front-cast','front-art','front-software','front-view','front-hud','front-audio','front'].map(file=>read('./dist/'+file+'.js')
 .replace(/^import .*;\s*$/gm,'').replace(/^export \{[^}]+\};$/gm,'').replace(/^export /gm,'')).join('\n');
// Keep the two entry points mutually exclusive in a file:// build, too.
const classic=read('./dist/game.js').replace(/^import .*;\s*$/gm,'');
const entry=read('./dist/entry.js')
  .replace("await import('./front.js')","{openFront}")
  .replace("return import('./game.js');",()=>"{\n"+classic+"\n}");
const code='(()=>{\n'+three+'\n'+bundle+'\n'+entry+'\n})();';
const html=read('./dist/index.html')
 .replace(/<link rel="stylesheet" href="\.\/(style|front)\.css">/g,(_,key)=>'<style>'+read('./dist/'+key+'.css')+'</style>')
 .replace('<script type="module" src="./entry.js"></script>',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync(new URL('./dist/BREACH.html',import.meta.url),html);
console.log('Built standalone BREACH.html ('+Buffer.byteLength(html)+' bytes)');
