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
