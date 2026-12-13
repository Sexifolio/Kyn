// The SVG build is authoritative. Raster social cards are a best-effort enhancement.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
function run(script,raster=false){
 return spawnSync(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],{stdio:'inherit',env:{...process.env,AKWE_RASTER_COVERS:raster?'1':'0'}});
}
const vector=run('./build-blog.mjs');
if(vector.status!==0)process.exit(vector.status??1);
const png=run('./render-blog-covers.mjs');
if(png.status===0){
 const final=run('./build-blog.mjs',true);
 if(final.status!==0)process.exit(final.status??1);
}else{
 console.warn('Optional PNG export unavailable. Publishing complete SVG covers with original PNG social fallback.');
}
