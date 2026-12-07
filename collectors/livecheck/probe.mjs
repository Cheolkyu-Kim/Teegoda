const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('offOf',h.includes('function offOf'),'old',h.includes('최대 ${fmt(disc'),'new',h.includes('2주 평균보다 최대'));
