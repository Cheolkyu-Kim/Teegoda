const j=await (await fetch('https://teegoda.com/days/real-2026-12-14.json?v='+Date.now())).text();
console.log('LIVE fs',(j.match(/"fs":1/g)||[]).length);
