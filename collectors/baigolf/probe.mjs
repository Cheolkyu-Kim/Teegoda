// 바이골프: 나라 지정 없이 검색하면 어떤 나라 골프장이 나오는지, 검색 자동완성이 쓰는 주소는 무엇인지 확인합니다. 공개 화면만 읽습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const date = '2026-12-14';
const page = async (p) => { await sleep(2000); return (await fetch(`${B}/list_c.php?${new URLSearchParams({ page: String(p), keyword: '', s_type: '', s_id: '', date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' })}`, { headers: H })).text(); };
const h = await page(1);
const last = Math.max(1, ...[...h.matchAll(/list_c\.php\?page=(\d+)/g)].map((x) => Number(x[1])));
const blocks = h.split('<div class="course_list_x">').slice(1);
console.log('ALL last page', last, 'courses on p1', blocks.length);
for (const b of blocks) console.log('C', (b.match(/<p class="course_title">([\s\S]*?)<\/p>/) || [])[1]?.trim(), '|', (b.match(/<p class="course_location"[^>]*>([\s\S]*?)<\/p>/) || [])[1]?.replace(/\s+/g, ' ').trim(), '| rows', (b.match(/<p class="time">/g) || []).length);
const ops = [...new Set([...h.matchAll(/["']((?:json|search|ajax)[a-z_]*\.php\?[^"']{0,60})["']/g)].map((m) => m[1]))];
console.log('OPS', JSON.stringify(ops));
for (const kw of ['上海', '海南', '광둥', '하이난', '중국']) {
  await sleep(2000);
  for (const op of ops.filter((o) => /search|keyword|auto/i.test(o)).slice(0, 2)) {
    try { const r = await fetch(`${B}/${op}${op.includes('?') ? '&' : '?'}keyword=${encodeURIComponent(kw)}&kw=${encodeURIComponent(kw)}`, { headers: H }); console.log('AC', kw, op, r.status, (await r.text()).replace(/\s+/g, ' ').slice(0, 800)); } catch (e) { console.log('AC', kw, op, e.message); }
  }
}
const k = h.indexOf('s_type');
let i = -1, n = 0; while ((i = h.indexOf('s_type', i + 1)) >= 0 && n++ < 6) console.log('STYPE', h.slice(Math.max(0, i - 300), i + 300).replace(/\s+/g, ' '));
