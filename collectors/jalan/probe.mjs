// 자란골프 probe 5: 달력 칸 종류.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const b = (await (await fetch('https://golf-jalan.net/search/?pn=1', { headers: H })).text()).replace(/\s+/g, ' ');
const cells = [...b.matchAll(/<td class="([^"]*date_\d+[^"]*)">(.*?)<\/td>/g)];
const kinds = new Map(); for (const m of cells) { const k = m[1].replace(/date_\d+/, '').trim() + ' | ' + m[2].replace(/href="[^"]*"/, 'href=…').slice(0, 120); kinds.set(k, (kinds.get(k) || 0) + 1); }
console.log('cells', cells.length); for (const [k, v] of [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(v, k);
const rows = (b.match(/jscCalendarCells/g) || []).length; console.log('rows', rows, 'hidden?', (b.match(/jscCalendarCells[^"]*" style="display: ?none/g) || []).length);
const i = b.indexOf('もっと見る'); console.log('more:', i, b.slice(i - 600, i + 300));
