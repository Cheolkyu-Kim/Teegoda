const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const B = 'https://reserve.accordiagolf.com';
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return r.text(); }
const h = await get(`${B}/search/regular/?/date/20261230/term/1/gid/030/exflpl/1`);
const sp = h.indexOf('id="search_result_sp"');
const idx = [...h.matchAll(/追加料金/g)].map((m) => m.index);
console.log('sp start', sp, 'len', h.length, '追加料金 at', idx.join(','));
const pids = [...h.matchAll(/submitSettingStart_0302\('030','(\d+)'/g)].map((m) => [m.index, m[1]]);
console.log('pid positions', pids.map(([i, p]) => `${i}:${p.slice(-4)}`).join(' '));
const i = idx[0]; console.log('before first 追加料金:', h.slice(i - 3000, i + 200).replace(/\s+/g, ' '));
// 토요일 날짜: 플랜 하나 상세
const h2 = await get(`${B}/search/regular/?/date/20270109/term/1/gid/030/exflpl/1`);
const p2 = (h2.match(/submitSettingStart_0302\('030','(\d+)','([\d/]+)'/) || []);
console.log('sat plan', p2[1], p2[2]);
if (p2[1]) { const t = await get(`${B}/settingCourseAndTime/?gid=030&pid=${p2[1]}&date=${p2[2]}`); const j = t.indexOf('割増料金'); console.log('sat detail:', t.slice(j, j + 400).replace(/\s+/g, ' ')); }
