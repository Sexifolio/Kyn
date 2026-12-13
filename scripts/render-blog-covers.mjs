// PNGs are build products, not hand-authored assets or runtime requests.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
let sharp;try{({default:sharp}=await import('sharp'))}catch(error){console.warn('Optional Sharp renderer unavailable:',error.message);process.exit(1)}
const dir=new URL('../blog/covers/',import.meta.url);
const {articles}=JSON.parse(readFileSync(new URL('../blog/content.json',import.meta.url),'utf8'));
for(let i=0;i<articles.length;i+=4){await Promise.all(articles.slice(i,i+4).map(async a=>{
 const input=fileURLToPath(new URL(a.slug+'.svg',dir));
 const output=fileURLToPath(new URL(a.slug+'.png',dir));
 await sharp(input).png({compressionLevel:7,palette:true,quality:90,dither:0.6}).toFile(output);
 const info=await sharp(output).metadata();if(info.width!==1200||info.height!==630||info.format!=='png')throw Error('Invalid cover '+a.slug);
}))}
console.log('Rendered',articles.length,'PNG social previews from SVG source');
