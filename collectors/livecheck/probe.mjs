const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE incHead',h.includes('function incHead'),'oldmsg',h.includes('캐디·카트는 예약처에서 확인'));
