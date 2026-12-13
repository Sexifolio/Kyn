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
  if(n*font*1.10>340)return null;
  const target=total*font/n,memo=new Map();
  function solve(i,k){
   if(k===0)return i===tokens.length?{score:0,lines:[]}:null;
   if(tokens.length-i<k)return null;
   const key=i+":"+k;if(memo.has(key))return memo.get(key);
   let best=null;
   for(let j=i+1;j<=tokens.length-k+1;j++){
    const line=tokens.slice(i,j).join(" "),w=widthUnits(line)*font;if(w>1010)break;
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
 for(const [maxLines,minFont] of [[3,64],[4,32]]){
  for(let font=94;font>=minFont;font-=2){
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
export function makeCover(a,topics,logo){
 const seed=hash(a.slug),r=rng(seed),p=palettes[a.topic]||palettes.budget;
 const {font,lines}=fitTitle(a.coverTitle||a.title),label=(topics[a.topic]||"Finance").toLocaleUpperCase("fr");
 const gX=(28+Math.floor(r()*45))+"%",gY=(18+Math.floor(r()*55))+"%";
 const step=[38,42,46,50][seed%4];
 let noise="";for(let i=0;i<144;i++){const x=(r()*84).toFixed(2),y=(r()*84).toFixed(2),rad=(0.3+r()*0.65).toFixed(2);noise+='<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+(i%3===0?"#ffffff":"#10251c")+'" opacity="'+(0.055+r()*0.10).toFixed(3)+'"/>'}
 const lineHeight=font*1.10, start=198+(340-lines.length*lineHeight)/2+font*.78;
 const title=lines.map((line,i)=>'<tspan x="72" y="'+(start+i*lineHeight).toFixed(1)+'">'+esc(line)+'</tspan>').join("");
 const badge=a.app==="che"?"FINANCES PERSONNELLES":a.app==="biz"?"FINANCES BUSINESS":"FINANCES PERSONNELLES & BUSINESS";
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc"><title id="title">'+esc(a.title)+'</title><desc id="desc">Couverture éditoriale Akwè, '+esc(topics[a.topic]||"Finance")+'.</desc><defs><linearGradient id="base" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0" stop-color="'+p[0]+'"/><stop offset=".55" stop-color="'+p[0]+'"/><stop offset="1" stop-color="'+p[1]+'"/></linearGradient><radialGradient id="glow" cx="'+gX+'" cy="'+gY+'" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><pattern id="grid" width="'+step+'" height="'+step+'" patternUnits="userSpaceOnUse"><path d="M'+step+' 0H0V'+step+'" fill="none" stroke="#101511" stroke-width="1" opacity=".12"/></pattern><pattern id="grain" width="84" height="84" patternUnits="userSpaceOnUse">'+noise+'</pattern></defs><rect width="1200" height="630" fill="url(#base)"/><rect width="1200" height="630" fill="url(#glow)"/><rect width="1200" height="630" fill="url(#grain)"/><rect width="1200" height="630" fill="url(#grid)"/><svg x="70" y="55" width="214" height="70" viewBox="'+esc(logo.vb)+'">'+logo.inner+'</svg><path d="M72 151H1128" stroke="#101511" opacity=".20"/><text x="72" y="181" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="2.3" fill="#101511">'+esc(label)+'</text><text font-family="DejaVu Sans, Arial, sans-serif" font-size="'+font+'" font-weight="700" letter-spacing="-1.4" fill="#101511">'+title+'</text><path d="M72 558H1128" stroke="#101511" opacity=".38"/><circle cx="80" cy="585" r="5" fill="#101511"/><text x="96" y="591" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="19" letter-spacing=".8" fill="#101511">'+esc(badge)+'</text><text x="1128" y="591" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="19" font-weight="700" fill="#101511">finance.fraoly.com</text></svg>';
}
