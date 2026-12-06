const r=await fetch('https://teegoda.com/?v='+Date.now(),{headers:{'cache-control':'no-cache'}});const t=await r.text();
console.log('status',r.status,'len',t.length,'reset-line',t.includes("st.tgt.clear();Object.assign(st,{nocaddy"));
