import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../dist/',import.meta.url);
test('standalone HTML contains a valid bundled engine and game without module imports',()=>{const html=fs.readFileSync(new URL('BREACH.html',root),'utf8');const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.ok(scripts.length>=2);for(const source of scripts)assert.doesNotThrow(()=>new vm.Script(source));assert.ok(html.includes('class WebGLRenderer'));assert.ok(html.includes('class Match'));assert.ok(html.includes('function startGame'));assert.equal(/<script[^>]+src=/.test(html),false);assert.equal(/<link[^>]+href="\.\//.test(html),false);});
test('all referenced UI elements exist once and engine remains licensed',()=>{const html=fs.readFileSync(new URL('index.html',root),'utf8'),game=fs.readFileSync(new URL('game.js',root),'utf8');const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);for(const m of game.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);assert.ok(fs.readFileSync(new URL('vendor/THREE-LICENSE.txt',root),'utf8').includes('MIT'));});
