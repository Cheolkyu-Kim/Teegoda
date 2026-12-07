const r=await fetch('https://teegoda.com/?v='+Date.now(),{headers:{'cache-control':'no-cache'}});const t=await r.text();
console.log('status',r.status,'fx',t.includes("krw(x.price,x.cur)"),'oldfx',t.includes("krw(x.price,'JPY')"),'hero',t.includes("overflow:visible;z-index:5"));
