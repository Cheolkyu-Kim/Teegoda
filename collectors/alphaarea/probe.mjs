const K = process.env.CALC_ALPHA_KEY || '';
for (const p of ['calc/prices.json', 'prices.json']) { const r = await fetch(`https://live.teegoda.com/a/${K}/${p}`); console.log('TRY ' + p + ' ' + r.status); if (r.ok) { const j = await r.json(); console.log('KEYS ' + Object.keys(j) + ' dates ' + (j.dates || []).length + ' ' + (j.dates || []).slice(0, 2) + '..' + (j.dates || []).slice(-1));
  const by = {}; for (const c of j.courses || []) { if (c.country === 'KR') continue; const k = c.country + ' ' + (c.area || '') + (c.sub ? ' / ' + c.sub : ''); by[k] = (by[k] || 0) + 1; }
  console.log('AREAS ' + JSON.stringify(Object.entries(by).sort()));
  console.log('SAMPLE ' + JSON.stringify((j.courses || []).slice(0, 2)).slice(0, 600)); break; } }
