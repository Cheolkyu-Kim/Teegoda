const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE leave',h.includes('id="leave"'),'incHead',h.includes('function incHead'));
