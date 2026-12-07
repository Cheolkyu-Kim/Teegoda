const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE nowrap',h.includes('white-space:nowrap;line-height:1.4;font-size:11px'),'offOf',h.includes('function offOf'),'oldDisc',h.includes('최대 ${fmt(disc'));
