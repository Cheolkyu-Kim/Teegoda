const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE detailAllin',h.includes('1인 기준'));
