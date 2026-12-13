import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {renderResources,templates} from './build-resources.mjs';
import {makeCover,blackLogo,coverPath,socialPath,coverAlt,hash} from './blog-covers.mjs';
const coverLogo=blackLogo(readFileSync(new URL('../brand/akwe.svg',import.meta.url),'utf8'));
const {articles,tools,topics}=JSON.parse(readFileSync(new URL('../blog/content.json',import.meta.url),'utf8'));
function render(data,toolsData,topics,coverLogo,raster=false,assetVersions={}){
const domain="https://finance.fraoly.com",files={};
const preferredImage=a=>raster?socialPath(a):coverPath(a);
const versioned=(path,version)=>version?path+"?v="+version:path;
const coverVersions=new Map(data.map(a=>[a.slug,makeCover(a,topics,coverLogo)]));
const coverSrc=a=>versioned(coverPath(a),hash(coverVersions.get(a.slug)).toString(16));
const asset=path=>versioned(path,assetVersions[path]);
const e=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const names={che:"Finances personnelles",biz:"Business",both:"Finances personnelles et business"};
const appName={che:"Akwè Ché",biz:"Akwè Biz",both:"Akwè"};
const cta=app=>`<aside class="cta ${app}"><strong>Passez des calculs au suivi quotidien.</strong><p>Enregistrez vos chiffres et revenez sur vos décisions avec ${appName[app]}.</p>${app!=="biz"?'<a class="button che" href="/che/?mode=signup">Essayer Akwè Ché</a> ':''}${app!=="che"?'<a class="button biz" href="/biz/">Essayer Akwè Biz</a>':''}</aside>`;
const header=`<header><div class="nav wrap"><a href="/?home" aria-label="Accueil Akwè"><img src="/brand/akwe.svg" width="105" height="42" alt="Akwè Fraoly"></a><nav aria-label="Navigation"><a href="/blog/">Articles</a><a href="/outils/">Calculateurs</a><a href="/modeles/">Modèles</a><a href="/gestion-financiere-benin/">Applications</a></nav></div></header>`;
const footer=`<footer class="wrap"><p>Akwè · Connaissez vos chiffres</p><nav aria-label="Liens de pied de page"><a href="/blog/">Blog</a><a href="/outils/">Outils</a><a href="/modeles/">Modèles</a><a href="/lexique-financier/">Lexique</a><a href="/finances-personnelles-benin/">Akwè Ché</a><a href="/gestion-financiere-entreprise-benin/">Akwè Biz</a><a href="mailto:contact@fraoly.com">Contact</a></nav><label class="akwe-theme-control" data-theme-control data-noi18n><span data-theme-label>Apparence</span><select data-theme-select><option value="dark" selected>Sombre</option><option value="light">Clair</option><option value="system">Système</option></select></label><p>© 2026 Fraoly · Cotonou</p></footer>`;
const shell=(title,desc,path,body,ld,cover=null)=>`<!doctype html><html lang="fr" data-akw-app="editorial"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)} | Akwè</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${domain+path}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#0b0d12"><meta property="og:type" content="${path.startsWith("/blog/")&&path!=="/blog/"?"article":"website"}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${domain+path}"><meta property="og:image" content="${domain+(cover?preferredImage(cover):"/og.png")}">${cover?`<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="${raster?"image/png":"image/svg+xml"}"><meta property="og:image:alt" content="${e(coverAlt(cover))}">${raster?"":`<meta property="og:image" content="${domain}/og.png">`}<meta name="twitter:image" content="${domain+(raster?socialPath(cover):"/og.png")}"><meta name="twitter:image:alt" content="${raster?e(coverAlt(cover)):"Akwè — Connaissez vos chiffres"}"><meta name="robots" content="max-image-preview:large">`:""}<meta name="twitter:card" content="summary_large_image"><script src="${asset("/shared/akwe-theme.js")}"></script><link rel="stylesheet" href="${asset("/blog/assets/blog.css")}"><link rel="stylesheet" href="${asset("/shared/akwe-theme.css")}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g,"\\u003c")}</script><script type="module" src="${asset("/blog/assets/ui.mjs")}"></script></head><body>${header}<main class="wrap">${body}</main>${footer}</body></html>`;
const bread=(section,path,title)=>`<nav class="crumb" aria-label="Fil d'Ariane"><a href="/?home">Accueil</a> / <a href="${path}">${section}</a>${title?` / <span aria-current="page">${e(title)}</span>`:""}</nav>`;
const schema=(type,title,desc,path,extra={})=>{const item={"@type":type,name:title,description:desc,url:domain+path,...extra};const section=path.startsWith("/blog/")?"/blog/":"/outils/";const crumbs=[{name:"Accueil",url:"/"},{name:section==="/blog/"?"Blog":"Calculateurs",url:section},...(path!==section?[{name:title,url:path}]:[])];return {"@context":"https://schema.org","@graph":[item,{"@type":"BreadcrumbList",itemListElement:crumbs.map((c,i)=>({"@type":"ListItem",position:i+1,name:c.name,item:domain+c.url}))}]}};
const image=(a,hero=false)=>`<img class="${hero?"article-cover":"tile-cover"}" src="${coverSrc(a)}" width="1200" height="630" alt="${hero?e(coverAlt(a)):""}" ${hero?'fetchpriority="high" decoding="async"':'loading="lazy" decoding="async"'}>`;
const card=a=>`<article class="tile article-tile" data-kind="${a.app}" data-topic="${e(a.topic)}" data-search="${e(a.title+" "+a.desc+" "+topics[a.topic])}"><a class="tile-media" href="/blog/${a.slug}/" aria-label="${e(a.title)}" tabindex="-1">${image(a)}</a><div class="tile-content"><span class="tag ${a.app}">${names[a.app]} · ${e(topics[a.topic])}</span><h2><a href="/blog/${a.slug}/">${e(a.title)}</a></h2><p>${e(a.desc)}</p><a class="read" href="/blog/${a.slug}/">Lire le guide →</a></div></article>`;
const toolCard=t=>`<article class="tile"><span class="tag ${t.app}">${names[t.app]}</span><h2><a href="/outils/${t.id}/">${e(t.title)}</a></h2><p>${e(t.desc)}</p><a class="read" href="/outils/${t.id}/">Faire le calcul →</a></article>`;
const calc=t=>`<section class="calc ${t.app}" aria-label="${e(t.title)}"><h2>${e(t.title)}</h2><p>${e(t.desc)} Aucun compte nécessaire ; les valeurs ne quittent pas cette page.</p><form data-calc="${t.id}"><fieldset disabled class="calc-fields"><div class="fields">${t.fields.map(([key,label,value,max,min])=>`<label>${e(label)}<input type="number" data-key="${key}" min="${min??(["mois","unites","heures"].includes(key)?1:0)}" ${max!=null?`max="${max}"`:"max=\"1000000000000\""} step="${["marge","remise"].includes(key)?"0.01":"1"}" required value="${value}"></label>`).join("")}</div><button class="button ${t.app}" type="submit">Calculer</button></fieldset><div class="outputs" aria-live="polite">${t.results.map((r,i)=>`<div><span>${e(r)}</span><output data-result="${i}" data-unit="${e(t.units?.[i]||"")}">—</output></div>`).join("")}</div></form><noscript>Activez JavaScript pour utiliser ce calculateur.</noscript><p><strong>Formule :</strong> ${e(t.formula||"")}</p><p class="small">${e(t.note)}</p></section>`;
const toc=a=>a.depth==="detailed"?`<nav class="article-toc" aria-label="Sommaire"><details open><summary>Dans ce guide</summary><ol>${a.sections.map(([h],i)=>`<li><a href="#section-${i+1}">${e(h)}</a></li>`).join("")}${a.tool?`<li><a href="#article-calculator">Calculateur interactif</a></li>`:""}${a.faq?.length?`<li><a href="#article-faq">Questions fréquentes</a></li>`:""}</ol></details></nav>`:"";
const extras=a=>`${a.faq?.length?`<section class="faq" id="article-faq"><h2>Questions fréquentes</h2>${a.faq.map(([q,r])=>`<details><summary>${e(q)}</summary><p>${e(r)}</p></details>`).join("")}</section>`:""}${a.sources?.length?`<section class="sources"><h2>Sources et lectures complémentaires</h2><p>Ces ressources expliquent les méthodes générales ; les exemples en FCFA sont fictifs. Les règles juridiques, fiscales et comptables peuvent varier selon le pays.</p><ul>${a.sources.map(s=>`<li><a href="${e(s.url)}">${e(s.label)}</a></li>`).join("")}</ul></section>`:""}`;
const guidance=`<p class="small">Contenu pédagogique et exemples fictifs, pas un conseil financier individualisé. Pour des décisions importantes ou vos obligations comptables, consultez un professionnel qualifié.</p>`;
const srcBiz=`<p class="small">Pour approfondir : <a href="https://epme.adpme.bj/gerer-votre-entreprise/gestion-comptable/">ADPME Bénin — Gestion comptable</a>.</p>`;
const check=new Set();const toolIds=new Set();for(const t of toolsData){if(!/^[a-z0-9-]+$/.test(t.id)||toolIds.has(t.id)||!names[t.app]||t.results.length!==t.units.length)throw Error("Invalid tool "+t.id);toolIds.add(t.id)}for(const a of data){if(!/^[a-z0-9-]+$/.test(a.slug)||check.has(a.slug)||a.sections.length<3||!/^\d{4}-\d{2}-\d{2}$/.test(a.datePublished||"")||!names[a.app]||!topics[a.topic]||(a.tool&&!toolsData.find(t=>t.id===a.tool)))throw Error("Invalid article "+a.slug);check.add(a.slug)}
const blogPath="/blog/";
const topicLinks=`<div class="topic-links">${Object.entries(topics).map(([id,name])=>`<a href="/blog/themes/${id}/">${e(name)} <span>${data.filter(a=>a.topic===id).length}</span></a>`).join("")}</div>`;
files["blog/index.html"]=shell("Blog : comprendre son argent et son business","Des guides en FCFA pour mieux gérer votre budget, vos dépenses, vos prix et vos bénéfices.",blogPath,`<section class="hero"><span class="eyebrow">Connaissez vos chiffres</span><h1>Comprenez votre argent.<br><em>Prenez de meilleures décisions.</em></h1><p>Des méthodes concrètes, des exemples en FCFA et des outils pour les finances de votre foyer comme de votre activité.</p><a class="button che" href="/outils/">Découvrir les calculateurs</a> <a class="button che" href="/modeles/">Télécharger les modèles</a> <a href="/lexique-financier/">Lexique financier</a></section><section><h2>Explorer par besoin</h2>${topicLinks}</section><section><h2>Les ${data.length} guides Akwè</h2><div class="filters"><label>Rechercher un article<input type="search" id="search" placeholder="Budget, prix, bénéfice…"></label><label>Catégorie<select id="category"><option value="all">Tous</option><option value="che">Finances personnelles</option><option value="biz">Business</option><option value="both">Les deux</option></select></label><label>Thème<select id="topic"><option value="all">Tous les thèmes</option>${Object.entries(topics).map(([id,name])=>`<option value="${id}">${e(name)}</option>`).join("")}</select></label></div><p id="count" role="status"></p><div class="tiles">${data.map(card).join("")}</div><button type="button" class="button che" id="show-more" hidden>Afficher plus d’articles</button></section><section><h2>Calculez avec vos propres chiffres</h2><div class="tiles">${[...toolsData.filter(t=>t.app==="che").slice(0,2),...toolsData.filter(t=>t.app==="biz").slice(0,2)].map(toolCard).join("")}</div><p><a href="/outils/">Voir tous les calculateurs →</a></p></section>`,schema("CollectionPage","Blog Akwè","Guides financiers en FCFA",blogPath));
for(const [id,name] of Object.entries(topics)){const path=`/blog/themes/${id}/`,group=data.filter(a=>a.topic===id);files[`blog/themes/${id}/index.html`]=shell(name,`Découvrez ${group.length} guides Akwè : ${name.toLowerCase()}.`,path,`${bread("Blog","/blog/",name)}<section class="hero"><span class="eyebrow">Thèmes Akwè</span><h1>${e(name)}</h1><p>${group.length} guides pratiques en FCFA, avec méthodes et exemples.</p></section><div class="tiles">${group.map(card).join("")}</div><section><h2>Autres thèmes</h2>${topicLinks}</section>`,schema("CollectionPage",name,`Guides Akwè : ${name}`,path));}
for(const a of data){const date=a.datePublished||"2026-12-13",modified=a.dateModified||date,dateLabel=new Intl.DateTimeFormat("fr-FR",{dateStyle:"long",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));const path=`/blog/${a.slug}/`;files[coverPath(a).slice(1)]=coverVersions.get(a.slug);const t=toolsData.find(x=>x.id===a.tool);const score=x=>Number(x.app===a.app)*2+Number(x.topic===a.topic)*5+Number(x.tool&&x.tool===a.tool)*4;const related=data.filter(x=>x.slug!==a.slug).sort((x,y)=>score(y)-score(x)).slice(0,3);files["blog/"+a.slug+"/index.html"]=shell(a.title,a.desc,path,`${bread("Blog","/blog/",a.title)}<article class="prose"><span class="tag ${a.app}">${names[a.app]} · <a href="/blog/themes/${a.topic}/">${e(topics[a.topic])}</a></span><h1>${e(a.title)}</h1><p class="lead">${e(a.desc)}</p><p class="small">Rédaction Akwè · <time datetime="${date}">${e(dateLabel)}</time> · ${Math.max(2,Math.ceil([...a.sections,...(a.faq||[])].map(x=>x.join(" ")).join(" ").split(/\s+/).length/180))} min de lecture</p><figure class="article-media">${image(a,true)}</figure>${toc(a)}${a.sections.map(([h,p],i)=>`<section id="section-${i+1}"><h2>${e(h)}</h2><p>${e(p)}</p></section>${i===1&&t?`<div id="article-calculator">${calc(t)}</div>`+`<p class="small"><a href="/outils/${t.id}/">Ouvrir le calculateur séparément →</a></p>`:""}`).join("")}${extras(a)}${templates.filter(t=>t.guide===a.slug).map(t=>`<aside class="cta ${t.app}"><strong>Appliquez ce guide à vos chiffres.</strong><p><a href="/modeles/${t.slug}/">${e(t.title)} — télécharger gratuitement →</a></p></aside>`).join("")}${cta(a.app)}${a.app!=="che"&&!a.sources?.length?srcBiz:""}${guidance}</article><section><h2>À lire ensuite</h2><div class="tiles">${related.map(card).join("")}</div></section>`,schema("Article",a.title,a.desc,path,{headline:a.title,datePublished:date,dateModified:modified,author:{"@type":"Organization",name:"Akwè par Fraoly",url:domain},publisher:{"@type":"Organization",name:"Fraoly",url:"https://fraoly.com/"},mainEntityOfPage:domain+path,inLanguage:"fr",image:{"@type":"ImageObject",url:domain+preferredImage(a),width:1200,height:630,caption:coverAlt(a)}}),a)}
files["outils/index.html"]=shell("Calculateurs financiers gratuits en FCFA","Calculez budget, épargne, prix de vente, coût, bénéfice et seuil de rentabilité.", "/outils/",`${bread("Outils","/outils/")}<section class="hero"><span class="eyebrow">Outils gratuits</span><h1>Faites vos propres calculs.</h1><p>Des simulateurs simples pour comprendre votre argent, sans compte et sans envoyer vos chiffres.</p></section><div class="tiles">${toolsData.map(toolCard).join("")}</div>`,schema("CollectionPage","Calculateurs Akwè","Outils financiers en FCFA","/outils/"));
for(const t of toolsData){const path=`/outils/${t.id}/`,related=data.filter(a=>a.tool===t.id);files[`outils/${t.id}/index.html`]=shell(t.title,t.desc,path,`${bread("Outils","/outils/",t.title)}<div class="prose"><span class="tag ${t.app}">${names[t.app]}</span><h1>${e(t.title)}</h1><p class="lead">${e(t.desc)}</p>${calc(t)}${templates.filter(m=>m.tool===t.id).map(m=>`<p><a href="/modeles/${m.slug}/">${e(m.title)} — télécharger gratuitement →</a></p>`).join("")}${cta(t.app)}${guidance}</div><section><h2>Comprendre le calcul</h2><div class="tiles">${related.map(card).join("")}</div></section>`,schema("WebApplication",t.title,t.desc,path,{applicationCategory:"FinanceApplication",operatingSystem:"Web",offers:{"@type":"Offer",price:0,priceCurrency:"XOF"}}))}

const landingPages=[
  {
    "slug": "gestion-financiere-benin",
    "title": "Application de gestion financière au Bénin",
    "brand": "Akwè par Fraoly",
    "desc": "Découvrez Akwè par Fraoly, deux outils web pour suivre vos finances personnelles et celles de votre activité au Bénin, en FCFA.",
    "intro": "Akwè par Fraoly rassemble Akwè Ché et Akwè Biz. Choisissez un espace pour votre foyer et un autre pour votre activité commerciale : vous pouvez comprendre vos chiffres sans mélanger les deux.",
    "sections": [
      [
        "Quel outil choisir ?",
        "Akwè Ché permet de noter les revenus, les dépenses, les soldes et les dettes personnelles. Akwè Biz sert à suivre les ventes, les charges, les coûts de revient et les simulations d'activité. Les deux outils s'utilisent depuis un navigateur."
      ],
      [
        "Pensé pour vos usages en FCFA",
        "Au Bénin, une même journée peut comprendre des paiements en espèces, des transactions Mobile Money et des opérations bancaires. Le suivi de ces mouvements dans un même espace permet de rapprocher les soldes. La saisie des opérations reste à votre initiative."
      ],
      [
        "Une identité claire",
        "Vous êtes sur Akwè par Fraoly, accessible à l'adresse finance.fraoly.com. Akwè Ché et Akwè Biz sont les noms des deux produits de Fraoly."
      ]
    ],
    "links": [
      [
        "/finances-personnelles-benin/",
        "Découvrir Akwè Ché"
      ],
      [
        "/gestion-financiere-entreprise-benin/",
        "Découvrir Akwè Biz"
      ],
      [
        "/blog/separer-argent-personnel-business/",
        "Séparer l'argent personnel et professionnel"
      ],
      [
        "/outils/",
        "Calculateurs gratuits en FCFA"
      ]
    ],
    "app": "both"
  },
  {
    "slug": "finances-personnelles-benin",
    "title": "Application de gestion des finances personnelles au Bénin",
    "brand": "Akwè Ché",
    "desc": "Suivez vos dépenses, revenus, budgets, économies et dettes en FCFA avec Akwè Ché, l'application de finances personnelles de Fraoly.",
    "intro": "Vous souhaitez savoir ce qu'il vous reste réellement après le loyer, les déplacements et les dépenses du foyer ? Akwè Ché rassemble les chiffres que vous enregistrez pour vous permettre de suivre votre situation.",
    "sections": [
      [
        "Suivez plusieurs portefeuilles",
        "Créez un portefeuille pour vos espèces, votre compte bancaire et votre Mobile Money. Enregistrez chaque opération sur le bon portefeuille et distinguez un transfert entre vos propres comptes d'une dépense. Akwè Ché ne suppose pas de connexion automatique à votre opérateur."
      ],
      [
        "Organisez le mois à votre rythme",
        "Classez les paiements par catégorie, fixez des budgets, suivez les prêts et emprunts, et observez vos objectifs d'épargne. Les dépenses payées plusieurs mois à l'avance peuvent être réparties sur la période correspondante."
      ],
      [
        "Commencez avec vos propres chiffres",
        "Créez votre espace, enregistrez vos soldes de départ et ajoutez vos premières opérations. Retrouvez votre compte sur téléphone et ordinateur lorsque la connexion et la synchronisation sont disponibles."
      ]
    ],
    "links": [
      [
        "/blog/budget-mensuel-fcfa/",
        "Guide du budget mensuel en FCFA"
      ],
      [
        "/blog/mobile-money-banque-especes/",
        "Gérer espèces, banque et Mobile Money"
      ],
      [
        "/outils/budget-mensuel/",
        "Calculer mon budget"
      ],
      [
        "/outils/objectif-epargne/",
        "Simuler un objectif d'épargne"
      ]
    ],
    "app": "che"
  },
  {
    "slug": "gestion-financiere-entreprise-benin",
    "title": "Logiciel de gestion financière pour petites entreprises au Bénin",
    "brand": "Akwè Biz",
    "desc": "Suivez les ventes, dépenses, coûts de revient, marges et besoins de trésorerie de votre commerce en FCFA avec Akwè Biz par Fraoly.",
    "intro": "Akwè Biz s'adresse aux commerçants, indépendants et petites entreprises qui veulent suivre leurs chiffres sans construire un tableur. Un espace distinct pour chaque activité aide à comprendre ce que celle-ci rapporte.",
    "sections": [
      [
        "Suivez les mouvements de votre activité",
        "Notez les ventes et les dépenses, les caisses et les dettes. Enregistrez vos charges et distinguez l'argent disponible de la rentabilité. Vous pouvez organiser plusieurs projets selon votre activité."
      ],
      [
        "Testez vos décisions avant de dépenser",
        "Calculez le coût de revient par lot, les charges fixes, le seuil de rentabilité et les besoins de départ. Enregistrez des simulations pour comparer les hypothèses sans les confondre avec des ventes réalisées."
      ],
      [
        "Un outil de pilotage, pas un remplacement de la comptabilité",
        "Commencez avec les chiffres de votre commerce, puis comparez les résultats aux opérations réelles. Akwè Biz ne remplace pas les obligations comptables ou fiscales ni les conseils d'un professionnel."
      ]
    ],
    "links": [
      [
        "/blog/benefice-reel-entreprise/",
        "Comprendre le bénéfice réel"
      ],
      [
        "/blog/gerer-caisse-commerce/",
        "Gérer la caisse d'un commerce"
      ],
      [
        "/outils/cout-de-revient/",
        "Calculer le coût de revient"
      ],
      [
        "/outils/seuil-rentabilite/",
        "Calculer le seuil de rentabilité"
      ]
    ],
    "app": "biz"
  }
];
const normalizeEditorial=s=>String(s).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
for(const [label,extract] of [["title",a=>a.title],["description",a=>a.desc],["body",a=>a.sections.map(s=>s.join(" ")).join(" ")]]){const seen=new Map();for(const a of data){const key=normalizeEditorial(extract(a));if(seen.has(key))throw Error("Duplicate article "+label+": "+seen.get(key)+" and "+a.slug);seen.set(key,a.slug);}}
for(const p of landingPages){
 const path="/"+p.slug+"/";
 const item={"@type":"WebPage",name:p.title,description:p.desc,url:domain+path,about:{"@type":"Brand",name:p.brand},publisher:{"@type":"Organization",name:"Fraoly",url:"https://fraoly.com/"}};
 const ld={"@context":"https://schema.org","@graph":[item,{"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Accueil",item:domain+"/"},{"@type":"ListItem",position:2,name:p.title,item:domain+path}]}]};
 const actions=p.app==="both"?'<a class="button che" href="/finances-personnelles-benin/">Découvrir Akwè Ché</a> <a class="button biz" href="/gestion-financiere-entreprise-benin/">Découvrir Akwè Biz</a>':p.app==="che"?'<a class="button che" href="/che/?mode=signup">Commencer avec Akwè Ché</a>':'<a class="button biz" href="/biz/">Ouvrir Akwè Biz</a>';
 const body='<nav class="crumb" aria-label="Fil d’Ariane"><a href="/?home">Accueil</a> / <span aria-current="page">'+e(p.brand)+'</span></nav><article class="prose"><span class="tag '+p.app+'">'+e(p.brand)+' · Bénin</span><h1>'+e(p.title)+'</h1><p class="lead">'+e(p.intro)+'</p><p>'+actions+'</p>'+p.sections.map(([h,t])=>'<section><h2>'+e(h)+'</h2><p>'+e(t)+'</p></section>').join("")+'<section><h2>Guides et outils pour aller plus loin</h2><ul>'+p.links.map(([url,label])=>'<li><a href="'+e(url)+'">'+e(label)+'</a></li>').join("")+'</ul></section><aside class="cta '+p.app+'"><strong>Connaissez vos chiffres avec Akwè par Fraoly.</strong><p>'+actions+'</p></aside></article>';
 files[p.slug+"/index.html"]=shell(p.title+" — "+p.brand,p.desc,path,body,ld);
}

const resources=renderResources({shell,e,domain,data,toolsData});
Object.assign(files,resources.files);
const articleByPath=new Map(data.map(a=>[`/blog/${a.slug}/`,a]));
const urls=["/",...resources.paths,...landingPages.map(p=>"/"+p.slug+"/"),"/blog/",...data.map(a=>`/blog/${a.slug}/`),...Object.keys(topics).map(id=>`/blog/themes/${id}/`),"/outils/",...toolsData.map(t=>`/outils/${t.id}/`)];
files["sitemap.xml"]=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(p=>`  <url><loc>${domain+p}</loc>${p==="/"?"<image:image><image:loc>"+domain+"/brand/akwe-che.svg</image:loc></image:image><image:image><image:loc>"+domain+"/brand/akwe-biz.svg</image:loc></image:image>":articleByPath.has(p)?`<image:image><image:loc>${domain+coverPath(articleByPath.get(p))}</image:loc></image:image>`:""}</url>`).join("\n")}\n</urlset>\n`;
return files;
}
const assetVersions=Object.fromEntries(["/blog/assets/blog.css","/blog/assets/ui.mjs","/shared/akwe-theme.css","/shared/akwe-theme.js"].map(path=>[path,hash(readFileSync(new URL('..'+path,import.meta.url),'utf8')).toString(16)]));
for(const [path,html] of Object.entries(render(articles,tools,topics,coverLogo,process.env.AKWE_RASTER_COVERS==='1',assetVersions))){const url=new URL('../'+path,import.meta.url);mkdirSync(new URL('.',url),{recursive:true});writeFileSync(url,html)}
console.log('Built',articles.length,'articles and',tools.length,'calculators');
