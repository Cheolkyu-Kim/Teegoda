const r=await fetch('https://teegoda.com/?v='+Date.now(),{headers:{'cache-control':'no-cache'}});const t=await r.text();
console.log('status ok',r.status,'bayes',t.includes("const bayes="));
