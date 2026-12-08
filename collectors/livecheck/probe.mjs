const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
const j=await (await fetch('https://teegoda.com/days/real-2026-12-21.json?v='+Date.now())).text();
console.log('LIVE mu',j.includes('모리셔스 > 모리셔스'),'slug',j.includes('"mauritius"'),'bangkokEn',j.includes('태국 > Bangkok'),'ovMU',h.includes("MU:'모리셔스'"));
