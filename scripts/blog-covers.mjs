// Deterministic, self-contained vector covers. No AI or remote assets.
export const WIDTH=1200, HEIGHT=630;
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const palettes={
 budget:["#E7FFF4","#00D4A0","#178E72"],
 habitudes:["#F0FFF0","#8FE5A0","#257B4F"],
 epargne:["#E9FFF9","#51D5C1","#087F78"],
 dettes:["#EAF4FF","#A9D7F2","#3B77A0"],
 prix:["#FFF8D7","#FEE103","#A77C00"],
 tresorerie:["#FFF0D3","#F6BC67","#A96127"],
 creation:["#FFFBE0","#F5DB72","#A7851C"],
 metiers:["#FFEBD8","#FFC89A","#A75C3A"]
};
export const coverPath=a=>"/blog/covers/"+a.slug+".svg";
export const socialPath=a=>"/blog/covers/"+a.slug+".png";
export const coverAlt=a=>"Couverture du guide Akwè : "+a.title;
export function hash(s){let h=2166136261;for(const ch of s){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let n=seed||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296}}
function widthUnits(s){return [...s.normalize("NFC")].reduce((w,ch)=>w+(ch===" "?0.38:/[ilI1.,:;!'’|]/.test(ch)?0.34:/[MW@%&]/.test(ch)?1.03:/[A-ZÀ-ÖØ-Þ]/.test(ch)?0.82:/[mw]/.test(ch)?0.9:0.69),0)}
// Conservative width estimation; no truncation. Keep number groups and FCFA together.
export function fitTitle(title){
 const tokens=title.trim().replace(/\s+/g," ").replace(/(\d) (?=\d{3}(?:\D|$))/g,"$1\u00a0").replace(/(\d) (FCFA|F CFA)/gi,"$1\u00a0$2").split(" ");
 const total=widthUnits(tokens.join(" "));
 // Optimize the breakpoints instead of greedily filling each line. Favor
 // balanced line lengths, avoid isolated words, and keep short French
 // connectors with the next word whenever the available space permits.
 const connector=/^(à|au|aux|de|du|des|en|et|la|le|les|un|une|son|sa|ses|pour)$/i;
 function partition(font,n){
  if(n*font*1.13>340)return null;
  const target=total*font/n,memo=new Map();
  function solve(i,k){
   if(k===0)return i===tokens.length?{score:0,lines:[]}:null;
   if(tokens.length-i<k)return null;
   const key=i+":"+k;if(memo.has(key))return memo.get(key);
   let best=null;
   for(let j=i+1;j<=tokens.length-k+1;j++){
    const line=tokens.slice(i,j).join(" "),w=widthUnits(line)*font;if(w>790)break;
    const rest=solve(j,k-1);if(!rest)continue;
    const orphan=j-i===1&&tokens.length>n?40000:0;
    const awkward=k>1&&connector.test(tokens[j-1])?25000:0;
    const score=(w-target)**2+orphan+awkward+rest.score;
    if(!best||score<best.score)best={score,lines:[line,...rest.lines]};
   }
   memo.set(key,best);return best;
  }
  return solve(0,n);
 }
 for(const [maxLines,minFont] of [[3,58],[4,32]]){
  for(let font=76;font>=minFont;font-=2){
   let best=null;
   for(let n=1;n<=maxLines;n++){const x=partition(font,n);if(!x)continue;const score=x.score+(n-1)*9000;if(!best||score<best.score)best={score,lines:x.lines}}
   if(best)return {font,lines:best.lines};
  }
 }
 throw Error("Cover title too long; use a shorter coverTitle: "+title);
}
export function blackLogo(svg){
 const vb=svg.match(/viewBox="([^"]+)"/)?.[1];
 const inner=svg.replace(/^[\s\S]*?<svg\b[^>]*>/,"").replace(/<\/svg>\s*$/,"").replace(/<title>[\s\S]*?<\/title>/g,"").replace(/fill="#FFFFFF"/gi,'fill="#101511"');
 if(!vb||!inner.includes("<path")||/#FFFFFF/i.test(inner))throw Error("Unexpected Akwè logo");
 return {vb,inner};
}
const motifs={
 budget:'<rect x="36" y="48" width="184" height="150" rx="16"/><path d="M36 91H220M75 73h12m17 0h12M70 124h36m-36 33h61m-61 24h94"/><circle cx="185" cy="144" r="18"/><path d="M185 135v18m-9-9h18"/>',
 habitudes:'<circle cx="128" cy="128" r="85"/><circle cx="128" cy="128" r="63" stroke-dasharray="4 9"/><path d="M128 76v52l37 24M105 35h46M128 28v17"/>',
 epargne:'<rect x="48" y="95" width="160" height="111" rx="20"/><path d="M67 95V74a26 26 0 0 1 26-26h70a26 26 0 0 1 26 26v21M75 125h106M128 142v44m-22-22h44"/><circle cx="128" cy="59" r="8" fill="currentColor" stroke="none"/>',
 dettes:'<path d="M38 85h180m-90-45v170M65 85l-30 66h60L65 85Zm126 0-30 66h60l-30-66ZM89 211h78"/><circle cx="128" cy="85" r="8" fill="currentColor"/>',
 prix:'<path d="M49 53h112l55 55-106 106-61-61z"/><circle cx="83" cy="87" r="10"/><path d="m108 164 55-55"/><circle cx="119" cy="119" r="9"/><circle cx="152" cy="153" r="9"/>',
 tresorerie:'<path d="M34 82h188m-31-31 31 31-31 31M222 174H34m31-31-31 31 31 31"/><circle cx="128" cy="128" r="29"/><path d="M119 119h18m-18 18h18"/>',
 creation:'<path d="M49 208V48m0 160h165M78 182l43-45 30 18 56-77m-30 0h30v30"/><circle cx="78" cy="182" r="5" fill="currentColor"/>',
 metiers:'<rect x="47" y="85" width="162" height="124" rx="12"/><path d="M47 119h162M97 85V64a14 14 0 0 1 14-14h34a14 14 0 0 1 14 14v21M112 119v19h32v-19"/><path d="M79 177h98"/>'
};
export function makeCover(a,topics,logo){
 const seed=hash(a.slug),r=rng(seed),p=palettes[a.topic]||palettes.budget;
 const {font,lines}=fitTitle(a.coverTitle||a.title),label=(topics[a.topic]||"Finance").toLocaleUpperCase("fr");
 const gX=(28+Math.floor(r()*45))+"%",gY=(18+Math.floor(r()*55))+"%";
 const step=[38,42,46,50][seed%4],angle=[-8,0,8][seed%3];
 let noise="";for(let i=0;i<144;i++){const x=(r()*84).toFixed(2),y=(r()*84).toFixed(2),rad=(0.3+r()*0.65).toFixed(2);noise+='<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+(i%3===0?"#ffffff":"#10251c")+'" opacity="'+(0.055+r()*0.10).toFixed(3)+'"/>'}
 const lineHeight=font*1.13, start=198+(340-lines.length*lineHeight)/2+font*.78;
 const title=lines.map((line,i)=>'<tspan x="72" y="'+(start+i*lineHeight).toFixed(1)+'">'+esc(line)+'</tspan>').join("");
 const badge=a.app==="che"?"FINANCES PERSONNELLES":a.app==="biz"?"FINANCES BUSINESS":"FINANCES PERSONNELLES & BUSINESS";
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc"><title id="title">'+esc(a.title)+'</title><desc id="desc">Couverture éditoriale Akwè, '+esc(topics[a.topic]||"Finance")+'.</desc><defs><linearGradient id="base" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0" stop-color="'+p[0]+'"/><stop offset=".55" stop-color="'+p[0]+'"/><stop offset="1" stop-color="'+p[1]+'"/></linearGradient><radialGradient id="glow" cx="'+gX+'" cy="'+gY+'" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><pattern id="grid" width="'+step+'" height="'+step+'" patternUnits="userSpaceOnUse"><path d="M'+step+' 0H0V'+step+'" fill="none" stroke="#101511" stroke-width="1" opacity=".13"/></pattern><pattern id="grain" width="84" height="84" patternUnits="userSpaceOnUse">'+noise+'</pattern><clipPath id="panel"><rect x="905" y="72" width="295" height="486"/></clipPath></defs><rect width="1200" height="630" fill="url(#base)"/><rect width="1200" height="630" fill="url(#glow)"/><rect width="1200" height="630" fill="url(#grain)"/><rect x="906" y="72" width="294" height="486" fill="url(#grid)" opacity=".75"/><g clip-path="url(#panel)"><circle cx="1080" cy="315" r="188" fill="'+p[1]+'" opacity=".44"/><circle cx="1080" cy="315" r="159" fill="none" stroke="'+p[2]+'" stroke-width="1.5" opacity=".32"/><circle cx="1080" cy="315" r="139" fill="none" stroke="#101511" stroke-width="1" opacity=".14"/></g><g transform="translate(924 187) rotate('+angle+' 128 128)" fill="none" stroke="#101511" color="#101511" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".86">'+(motifs[a.topic]||motifs.budget)+'</g><svg x="70" y="55" width="214" height="70" viewBox="'+esc(logo.vb)+'">'+logo.inner+'</svg><path d="M72 151H866" stroke="#101511" opacity=".20"/><text x="72" y="181" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="2.3" fill="#101511">'+esc(label)+'</text><text font-family="DejaVu Sans, Arial, sans-serif" font-size="'+font+'" font-weight="700" letter-spacing="-1.4" fill="#101511">'+title+'</text><path d="M72 558H1128" stroke="#101511" opacity=".38"/><circle cx="80" cy="585" r="5" fill="#101511"/><text x="96" y="591" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="15" letter-spacing="1.2" fill="#101511">'+badge+'</text><text x="1128" y="591" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#101511">finance.fraoly.com</text></svg>';
}
