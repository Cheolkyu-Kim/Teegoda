const BASE='https://www.kakao.golf';const sleep=ms=>new Promise(r=>setTimeout(r,ms));const UA='Mozilla/5.0 (compatible; TigodaBot/0.1)';
async function post(p,b){await sleep(1500);const r=await fetch(BASE+p,{method:'POST',headers:{'Content-Type':'application/json',Origin:BASE,Referer:BASE+'/tee-time','User-Agent':UA},body:JSON.stringify(b)});const t=await r.text();try{return JSON.parse(t)}catch{return {status:r.status}}}
async function get(p){await sleep(1500);const r=await fetch(p.startsWith('http')?p:BASE+p,{headers:{'User-Agent':UA}});return r.text()}
const html=await get('/tee-time?area=2');
const nuxt=html.match(/__NUXT_DATA__[^>]*>([\s\S]*?)<\/script>/);console.log('NUXTDATA',nuxt?nuxt[1].slice(0,1500):'none');
const scripts=[...new Set([...html.matchAll(/\/_nuxt\/[A-Za-z0-9_.-]+\.js/g)].map(m=>m[0]))];console.log('SCRIPTS',scripts.length);
for(const s of scripts){const t=await get(s);for(const k of ['isOnlyRegion','query.area','areas1s:[']){let i=t.indexOf(k),n=0;while(i>=0&&n<2){console.log('JS',s,k,'::',t.slice(Math.max(0,i-300),i+300).replace(/\s+/g,' '));i=t.indexOf(k,i+1);n++}}}
const info=await post('/api/golf/info/list',{appVersion:'1'});
const ar={};(info.list||[]).forEach(x=>{const k=x.area1+'|'+x.area2;ar[k]=(ar[k]||0)+1});console.log('AREAS',JSON.stringify(ar));
