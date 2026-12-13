/* Akwè appearance: one device preference for the whole origin.
 * Never reads or writes any financial or account data. Runs before CSS. */
(function () {
  'use strict';
  const KEY = 'akwe:appearance';
  const values = ['dark','light','system'];
  const valid = value => values.includes(value) ? value : 'dark';
  const root = document.documentElement;
  const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: light)') : null;
  let preference = 'dark';
  try { preference = valid(localStorage.getItem(KEY)); } catch (_) {}
  const words = {
    fr: { appearance:'Apparence', dark:'Sombre', light:'Clair', system:'Système' },
    en: { appearance:'Appearance', dark:'Dark', light:'Light', system:'System' }
  };
  const labels = lang => words[String(lang || root.lang || 'fr').toLowerCase().startsWith('en') ? 'en' : 'fr'];
  const effective = () => preference === 'system' ? (media && media.matches ? 'light' : 'dark') : preference;
  function syncControls() {
    const t=labels();
    for (const control of document.querySelectorAll('[data-theme-control]')) {
      const label=control.querySelector('[data-theme-label]');
      if(label && label.textContent !== t.appearance) label.textContent=t.appearance;
      const select=control.querySelector('[data-theme-select]');
      if(!select)continue;
      for(const option of select.options)if(t[option.value] && option.textContent!==t[option.value])option.textContent=t[option.value];
      select.value=preference;
    }
  }
  // CSS chooses the appropriate existing logo without replacing application DOM.
  function apply() {
    const mode=effective();
    root.dataset.theme=mode;
    root.dataset.themePreference=preference;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute('content',mode==='light'?'#f5f7f9':'#0b0d12');
    syncControls();
  }
  function set(value) {
    preference=valid(value);
    try { localStorage.setItem(KEY,preference); } catch (_) {}
    apply();
    return effective();
  }
  function control(lang) {
    const t=labels(lang);
    return '<label class="akwe-theme-control" data-theme-control data-noi18n><span data-theme-label>'+t.appearance+'</span><select data-theme-select>'+values.map(v=>'<option value="'+v+'"'+(v===preference?' selected':'')+'>'+t[v]+'</option>').join('')+'</select></label>';
  }
  window.AkweTheme=Object.freeze({get:()=>preference,effective,set,control});
  // Run synchronously, before the first style sheet, to avoid a theme flash.
  apply();
  document.addEventListener('change',event=>{
    if(event.target && event.target.matches && event.target.matches('[data-theme-select]'))set(event.target.value);
  });
  window.addEventListener('storage',event=>{
    if(event.key===KEY || event.key===null){preference=valid(event.key===null?null:event.newValue);apply();}
  });
  const onSystem=()=>{if(preference==='system')apply();};
  if(media){if(media.addEventListener)media.addEventListener('change',onSystem);else if(media.addListener)media.addListener(onSystem);}
  document.addEventListener('DOMContentLoaded',apply,{once:true});
  if(typeof MutationObserver==='function')new MutationObserver(syncControls).observe(root,{attributes:true,attributeFilter:['lang']});
})();
