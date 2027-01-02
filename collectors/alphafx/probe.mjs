const K = process.env.CALC_ALPHA_KEY || '';
for (const u of [`https://live.teegoda.com/a/${K}/prices.json`, 'https://teegoda.com/']) { const t = await (await fetch(u)).text(); const m = [...t.matchAll(/.{0,80}"USD"\s*:\s*[\d.]+.{0,80}/g)].slice(0, 3).map((x) => x[0]); console.log('FX ' + u.replace(K, 'K') + ' ' + t.length + ' ' + JSON.stringify(m)); }
const r = await fetch('https://data.xotelo.com/api/rates?hotel_key=g293917-d302813&chk_in=2027-01-15&chk_out=2027-01-16&currency=USD&adults=2'); console.log('SHANG ' + (await r.text()).slice(0, 900));
