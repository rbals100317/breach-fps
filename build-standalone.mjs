import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const source=read('./dist/vendor/three.module.js');
const exportMatch=source.match(/export\s*\{([^}]+)\};?\s*$/);
if(!exportMatch)throw new Error('Three.js export format is not supported');
const exports=exportMatch[1].split(',').map(item=>{const parts=item.trim().split(/\s+as\s+/);return parts.length===2?parts[1]+':'+parts[0]:parts[0];}).join(',');
const three='const THREE=(()=>{'+source.slice(0,exportMatch.index)+'\nreturn {'+exports+'};})();';
const bundle=['play-guard','maps','relay','cache','beacons','station','navigation','utility','ai','blades','core','feedback','stride','footfalls','acoustic','foley','sound','hands','effects','aftermath','flair','casings','motion','landmarks','districts','props','orbit','visibility','terrain','imprints','scars','environment','textiles','gloves','palm','locomotion','inlays','awakening','crests','halo','skins','finish','sculpt','patina','relief','regalia','front-tailor','edition','actors','posters','crew','armory','observer','record','practice','court','range','cartography','trials','track','tour','resolution','rewind','archive','cinema','atlas','tape-file','moments','chart','review','sideline','front-control','front-roster','front-structures','front-sight','front-shadows','front-earth','saltwind','mirage','mirage-siege','ashfall','front-village','ash-art','front-kit','front-trace','front-drive','front-surge','front-launcher','front-flow','front-match','front-recover','front-relics','front-bursts','front-weather','front-ruins','front-harbour','front-grove','front-night','front-coast','mirage-art','front-motion','front-cast','front-surface','front-vista','front-outfit','front-livery','front-fleet','front-coach','front-marker','front-art','front-studio','front-pixels','front-software','front-finish','front-sun','front-view','front-hud','front-audio','front-desk','front-tour','front'].map(file=>read('./dist/'+file+'.js')
 .replace(/^import .*;\s*$/gm,'').replace(/^export \{[^}]+\};$/gm,'').replace(/^export /gm,'')).join('\n');
// Keep the two entry points mutually exclusive in a file:// build, too.
const classic=read('./dist/game.js').replace(/^import .*;\s*$/gm,'');
const entry=read('./dist/entry.js')
  .replace("await import('./front.js')","{openFront}")
  .replace("return import('./game.js');",()=>"{\n"+classic+"\n}");
const code='(()=>{\n'+three+'\n'+bundle+'\n'+entry+'\n})();';
// Pages can retain old dependencies even after index.html is refreshed.
// Resolve every module (including dynamic imports) by its own content hash.
// Strip the previous generated block before building either output, so the
// hosted build remains byte-for-byte repeatable across local and CI runs.
const indexFile=new URL('./dist/index.html',import.meta.url);
const original=read('./dist/index.html');
const page=original
  .replace(/<script type="importmap" id="breachModules">[\s\S]*?<\/script>\n?/,'')
  .replace(/((?:src|href)="\.\/(?:entry\.js|front\.css|style\.css))\?v=[a-f0-9]+"/g,'$1"');
const versioned=file=>file+'?v='+createHash('sha256').update(read('./dist/'+file)).digest('hex').slice(0,12);
const imports={};
for(const file of fs.readdirSync(new URL('./dist/',import.meta.url),{recursive:true}).sort()){
  if(file.endsWith('.js')&&file!=='entry.js'){
    const path='./'+file.replaceAll('\\','/');
    imports[path]=versioned(path);
  }
}
const mapTag='<script type="importmap" id="breachModules">'+JSON.stringify({imports},null,1)+'</script>\n';
const hosted=page
  .replace('<script type="module" src="./entry.js"></script>',()=>mapTag+'<script type="module" src="'+versioned('./entry.js')+'"></script>')
  .replace(/href="(\.\/(?:front|style)\.css)"/g,(_,file)=>'href="'+versioned(file)+'"');
if(original!==hosted)fs.writeFileSync(indexFile,hosted);
const html=page
 .replace(/<link rel="stylesheet" href="\.\/(style|front)\.css">/g,(_,key)=>'<style>'+read('./dist/'+key+'.css')+'</style>')
 .replace('<script type="module" src="./entry.js"></script>',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync(new URL('./dist/BREACH.html',import.meta.url),html);
console.log('Built standalone BREACH.html ('+Buffer.byteLength(html)+' bytes)');
