import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
const {articles,tools,topics}=JSON.parse(readFileSync(new URL('../blog/content.json',import.meta.url),'utf8'));const paths=['/blog/','/outils/',...articles.map(a=>'/blog/'+a.slug+'/'),...tools.map(t=>'/outils/'+t.id+'/'),...Object.keys(topics).map(t=>'/blog/themes/'+t+'/')];const root=new URL('../',import.meta.url);const page=p=>new URL(p.slice(1)+'index.html',root);test('content keys and unique pages',()=>{assert.equal(new Set(paths).size,paths.length);for(const a of articles){assert.ok(topics[a.topic]);assert.ok(a.sections.length>=3);if(a.tool)assert.ok(tools.some(t=>t.id===a.tool));}});test('editorial pages, canonical URLs, internal links and sitemap',()=>{const sitemap=readFileSync(new URL('sitemap.xml',root),'utf8');for(const p of paths){const html=readFileSync(page(p),'utf8');assert.ok(html.includes('rel="canonical" href="https://finance.fraoly.com'+p+'"'),p);assert.ok(sitemap.includes('<loc>https://finance.fraoly.com'+p+'</loc>'),p);assert.ok(html.includes('BreadcrumbList'),p);for(const [,href] of html.matchAll(/href="(\/(?:blog|outils)\/[^"#?]*)"/g)){if(href.endsWith('/'))assert.ok(existsSync(page(href)),p+' → '+href)}}});

test('Benin product landing pages are unique, indexable and linked',()=>{
 const urls=['/gestion-financiere-benin/','/finances-personnelles-benin/','/gestion-financiere-entreprise-benin/'];
 const sitemap=readFileSync(new URL('sitemap.xml',root),'utf8');
 const home=readFileSync(new URL('index.html',root),'utf8');
 const titles=new Set();
 for(const p of urls){
  const html=readFileSync(page(p),'utf8');
  assert.ok(html.includes('rel="canonical" href="https://finance.fraoly.com'+p+'"'),p);
  assert.ok(sitemap.includes('<loc>https://finance.fraoly.com'+p+'</loc>'),p);
  assert.ok(home.includes('href="'+p+'"'),p);
  assert.ok(!/<meta[^>]+content="[^"]*noindex/i.test(html),p);
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];assert.ok(title&&!titles.has(title),p);titles.add(title);
  assert.ok(html.includes('BreadcrumbList'),p);
  for(const [,href] of html.matchAll(/href="(\/(?:blog|outils)\/[^"#?]*)"/g))if(href.endsWith('/'))assert.ok(existsSync(page(href)),p+' → '+href);
 }
});

import {templates,glossary,makeCSV} from '../scripts/build-resources.mjs';
test('resource library: unique templates, glossary and working links',()=>{
 const sitemap=readFileSync(new URL('sitemap.xml',root),'utf8');
 const home=readFileSync(new URL('index.html',root),'utf8');
 const resourcePaths=['/modeles/','/lexique-financier/',...templates.map(t=>'/modeles/'+t.slug+'/')];
 assert.equal(new Set(resourcePaths).size,resourcePaths.length);
 assert.equal(new Set(glossary.map(([term])=>term)).size,glossary.length);
 assert.ok(home.includes('href="/modeles/"'));
 assert.ok(home.includes('href="/lexique-financier/"'));
 const titles=new Set();
 for(const p of resourcePaths){
  const html=readFileSync(page(p),'utf8');
  assert.ok(html.includes('rel="canonical" href="https://finance.fraoly.com'+p+'"'),p);
  assert.equal(sitemap.split('<loc>https://finance.fraoly.com'+p+'</loc>').length,2,p);
  assert.ok(html.includes('BreadcrumbList'),p);
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];assert.ok(title&&!titles.has(title),p);titles.add(title);
  for(const [,href] of html.matchAll(/href="(\/(?:blog|outils|modeles|lexique-financier)\/[^"#?]*)"/g))if(href.endsWith('/'))assert.ok(existsSync(page(href)),p+' → '+href);
 }
 for(const t of templates){
  const p='/modeles/'+t.slug+'/';
  const csv=readFileSync(new URL(p.slice(1)+'modele.csv',root),'utf8');
  assert.equal(csv,makeCSV(t),p);
  assert.equal(csv.trimEnd().split(/\r\n/).length,t.blank.length+1,p);
  assert.ok(readFileSync(page(p),'utf8').includes('href="'+p+'modele.csv"'));
  assert.ok(readFileSync(page('/blog/'+t.guide+'/'),'utf8').includes('href="'+p+'"'));
  if(t.tool)assert.ok(readFileSync(page('/outils/'+t.tool+'/'),'utf8').includes('href="'+p+'"'));
 }
 assert.ok(readFileSync(page('/lexique-financier/'),'utf8').includes('DefinedTermSet'));
});
