const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const B = 'https://reserve.accordiagolf.com';
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return r.text(); }
for (const d of ['20261230', '20270109', '20270112']) {
  const h = await get(`${B}/search/regular/?/date/${d}/term/1/gid/030/exflpl/1`);
  const pc = h.slice(0, h.indexOf('id="search_result_sp"'));
  // PC 블록에서 pid 와 追加料金 짝
  const blocks = pc.split(/submitSettingStart_0302\('030','/).slice(1);
  const seen = new Set();
  for (const b of blocks) { const pid = b.slice(0, 20); if (seen.has(pid)) continue; const m = b.match(/追加料金<\/div><div class="m-info__desc">([\s\S]*?)<\/div>/); if (m) { seen.add(pid); console.log(d, pid, m[1].replace(/<br\/?>/g, '/').replace(/\s+/g, '')); } }
  const pid = [...seen][0] || '30300000000000004067';
  const t = await get(`${B}/settingCourseAndTime/?gid=030&pid=${pid}&date=${d.slice(0, 4)}/${d.slice(4, 6)}/${d.slice(6)}`);
  const i = t.indexOf('割増料金'); console.log(`detail ${d} ${pid}:`, t.slice(i - 100, i + 700).replace(/\s+/g, ' '));
}
