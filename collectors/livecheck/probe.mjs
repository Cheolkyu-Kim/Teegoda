const t=Date.now();const j=await (await fetch('https://teegoda.com/days/real-2026-12-09.json?v='+t)).json();
const cn=j.courses.filter(c=>c.country==='CN');const us=j.courses.filter(c=>c.country==='US');
console.log('status ok','HK/MO left',j.courses.filter(c=>c.country==='HK'||c.country==='MO').length,'CN areas',[...new Set(cn.map(c=>c.area))].slice(0,4).join(' | '),'US',us.slice(0,2).map(c=>c.name+' / '+c.nameEn).join(' | '));
