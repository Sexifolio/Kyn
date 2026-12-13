import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../shared/akwe-theme.js',import.meta.url),'utf8');
function boot(initial=null,lightOS=false,denied=false){
 const events={},docEvents={},map=new Map(initial==null?[]:[['akwe:appearance',initial]]),root={dataset:{},lang:'fr'},meta={setAttribute(k,v){this[k]=v}},media={matches:lightOS,addEventListener(k,f){events.media=f}};
 const document={documentElement:root,querySelector:()=>meta,querySelectorAll:()=>[],addEventListener(k,f){docEvents[k]=f}};
 const window={matchMedia:()=>media,addEventListener(k,f){events[k]=f}};
 const localStorage={getItem(k){if(denied)throw Error('blocked');return map.get(k)||null},setItem(k,v){if(denied)throw Error('blocked');map.set(k,v)}};
 runInNewContext(script,{document,window,localStorage});
 return {theme:window.AkweTheme,root,meta,media,events,docEvents,map};
}
test('default dark, explicit light persists, meta follows and choice survives navigation',()=>{const a=boot();assert.equal(a.root.dataset.theme,'dark');a.theme.set('light');assert.equal(a.root.dataset.theme,'light');assert.equal(a.meta.content,'#f5f7f9');assert.equal(a.map.get('akwe:appearance'),'light');assert.equal(boot(a.map.get('akwe:appearance')).theme.effective(),'light');assert.match(a.theme.control('en'),/Appearance/);assert.match(a.theme.control('fr'),/Clair/);});
test('system mode tracks OS; explicit preferences ignore system changes; storage updates same-origin tabs',()=>{const a=boot('system',true);assert.equal(a.theme.effective(),'light');a.media.matches=false;a.events.media();assert.equal(a.root.dataset.theme,'dark');a.theme.set('light');a.events.media();assert.equal(a.root.dataset.theme,'light');a.events.storage({key:'unrelated',newValue:'dark'});assert.equal(a.theme.get(),'light');a.events.storage({key:'akwe:appearance',newValue:'dark'});assert.equal(a.root.dataset.theme,'dark');a.events.storage({key:null,newValue:null});assert.equal(a.theme.get(),'dark');});
test('invalid preference and unavailable storage fail safely; delegated select updates theme',()=>{const a=boot('invalid',true,true);assert.equal(a.theme.get(),'dark');a.docEvents.change({target:{matches:s=>s==='[data-theme-select]',value:'light'}});assert.equal(a.theme.get(),'light');assert.equal(a.root.dataset.theme,'light');a.theme.set('bogus');assert.equal(a.theme.get(),'dark');});
test('entry pages and app settings use shared assets; offline cache includes them',()=>{const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');for(const p of ['index.html','che/index.html','biz/index.html','blog/index.html','outils/index.html']){const h=read(p);assert.ok(h.includes('/shared/akwe-theme.js'),p);assert.ok(h.includes('/shared/akwe-theme.css'),p);}assert.match(read('che/index.html'),/AkweTheme\.control\(LANG\)/);assert.match(read('biz/app.mjs'),/AkweTheme\.control\(fr/);assert.match(read('biz/sw.js'),/\/shared\/akwe-theme\.css/);assert.match(read('index.html'),/data-theme-select/);});
