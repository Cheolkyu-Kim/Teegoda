const r=await fetch('https://teegoda.com/?v='+Date.now(),{headers:{'cache-control':'no-cache'}});const t=await r.text();
console.log('status',r.status,'rec',t.includes("usualOff"),'range',t.includes("RMAX=7"));
