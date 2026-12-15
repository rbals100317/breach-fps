import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../dist/',import.meta.url);
test('standalone HTML contains a valid bundled engine and game without module imports',()=>{const html=fs.readFileSync(new URL('BREACH.html',root),'utf8');const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.ok(scripts.length>=2);for(const source of scripts)assert.doesNotThrow(()=>new vm.Script(source));assert.ok(html.includes('class WebGLRenderer'));assert.ok(html.includes('class Match'));assert.ok(html.includes('function startGame'));assert.equal(/<script[^>]+src=/.test(html),false);assert.equal(/<link[^>]+href="\.\//.test(html),false);});
test('all referenced UI elements exist once and engine remains licensed',()=>{const html=fs.readFileSync(new URL('index.html',root),'utf8'),game=fs.readFileSync(new URL('game.js',root),'utf8');const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);for(const m of game.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);assert.ok(fs.readFileSync(new URL('vendor/THREE-LICENSE.txt',root),'utf8').includes('MIT'));});

test('Hosted module and stylesheet URLs follow their contents while offline HTML stays self-contained',async()=>{
 const {createHash}=await import('node:crypto');
 const html=fs.readFileSync(new URL('index.html',root),'utf8');
 const offline=fs.readFileSync(new URL('BREACH.html',root),'utf8');
 const start='<script type="importmap" id="breachModules">';
 assert.equal(html.split(start).length,2);
 assert.ok(html.indexOf(start)<html.indexOf('<script type="module"'));
 const {imports}=JSON.parse(html.split(start)[1].split('</script>')[0]);
 const files=fs.readdirSync(root,{recursive:true}).map(p=>'./'+p.replaceAll('\\','/'));
 for(const path of files.filter(p=>/\.(js|css)$/.test(p))){
   const token=createHash('sha256').update(fs.readFileSync(new URL(path,root))).digest('hex').slice(0,12);
   const expected=path+'?v='+token;
   if(path==='./entry.js'||path.endsWith('.css'))assert.ok(html.includes('"'+expected+'"'));
   else assert.equal(imports[path],expected);
 }
 assert.ok(!offline.includes(start));
});
