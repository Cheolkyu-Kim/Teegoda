const t=Date.now();const h=await (await fetch('https://teegoda.com/?v='+t)).text();const b=await (await fetch('https://teegoda.com/days/baseline.json?v='+t)).json();
console.log('status ok','usual',h.includes("평소보다 싸게 나온 티타임"),'l',Object.keys(b.l||{}).length);
