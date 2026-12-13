import {calculate} from './calculations.mjs';
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
for(const form of document.querySelectorAll('[data-calc]')){const update=()=>{const results=form.querySelectorAll('output');if(!form.checkValidity()){results.forEach(o=>o.textContent='—');return}const v=Object.fromEntries([...form.querySelectorAll("[data-key]")].map(input=>[input.dataset.key,Number(input.value)]));const vals=calculate(form.dataset.calc,v);vals.forEach((n,i)=>{results[i].textContent=n===null||!Number.isFinite(n)?'Non calculable':fmt.format(n)+(results[i].dataset.unit||"")})};form.addEventListener('submit',ev=>{ev.preventDefault();update()});form.addEventListener('input',update);form.querySelector('fieldset').disabled=false;update()}
const search=document.querySelector('#search'),category=document.querySelector('#category'),topic=document.querySelector('#topic'),more=document.querySelector('#show-more');
if(search&&category){
  const tiles=[...document.querySelectorAll('[data-search]')],count=document.querySelector('#count'),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const batch=24;let limit=batch;
  const filter=()=>{let n=0,visible=0;const words=norm(search.value).trim().split(/\s+/);
    for(const t of tiles){const match=(category.value==='all'||t.dataset.kind===category.value||t.dataset.kind==='both')&&(!topic||topic.value==='all'||t.dataset.topic===topic.value)&&words.every(word=>norm(t.dataset.search).includes(word));if(match)n++;const show=match&&(!more||n<=limit);t.hidden=!show;if(show)visible++}
    count.textContent=n===0?'Aucun article trouvé. Essayez un autre terme ou thème.':visible===n?n+' article'+(n===1?'':'s'):visible+' sur '+n+' articles';
    if(more)more.hidden=visible>=n;
  };
  const reset=()=>{limit=batch;filter()};
  search.addEventListener('input',reset);category.addEventListener('change',reset);topic?.addEventListener('change',reset);
  more?.addEventListener('click',()=>{const first=tiles.find(t=>t.hidden&&(category.value==='all'||t.dataset.kind===category.value||t.dataset.kind==='both')&&(!topic||topic.value==='all'||t.dataset.topic===topic.value)&&norm(search.value).trim().split(/\s+/).every(word=>norm(t.dataset.search).includes(word)));limit+=batch;filter();first?.querySelector('a')?.focus()});
  filter();
}
