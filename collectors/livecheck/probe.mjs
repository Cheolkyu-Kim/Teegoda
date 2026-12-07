const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
const j=await (await fetch('https://teegoda.com/days/real-2026-12-14.json?v='+Date.now())).text();
console.log('LIVE kopLabel',h.includes("카트 선택(별도)'"),'fs',(j.match(/"fs":1/g)||[]).length,'len',j.length);
