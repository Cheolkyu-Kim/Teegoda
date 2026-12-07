const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE joinOf',h.includes('function joinOf'),'nocaddy',h.includes('셀프 플레이 (노캐디)'),'offOf',h.includes('function offOf'));
