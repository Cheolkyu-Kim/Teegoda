const t=Date.now();const h=await (await fetch('https://teegoda.com/?v='+t)).text();const j=await (await fetch('https://teegoda.com/days/real-2026-12-14.json?v='+t)).json();
console.log('status ok','auto',h.includes("R.length===1&&!st.region"),'SG',[...new Set(j.courses.filter(c=>c.country==='SG').map(c=>c.area))].join('|'),'old',j.courses.filter(c=>/싱가폴|퀸즐랜드 주/.test(c.area)).length);
