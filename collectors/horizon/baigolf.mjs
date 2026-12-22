// 바이골프가 며칠 뒤 날짜까지 가격을 여는지 확인(지역 몇 곳 첫 쪽만). 사용법: node collectors/horizon/baigolf.mjs "날짜 날짜"
const B = 'https://www.baigolf.com', H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { await sleep(3000); const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(90000) }); if (r.status === 403 || r.status === 429) { console.log('차단', r.status); process.exit(0); } return r.text(); };
const home = await get(`${B}/list_c.php?lan=ko_kr`);
const areas = JSON.parse(home.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]);/)[1]);
const regs = [['태국', 7187]];
for (const a of areas) { const l = a.area_list || []; if (l.length) regs.push([`${a.area_name}>${l[0].region_name}`, l[0].region_id]); if (l.length > 6) regs.push([`${a.area_name}>${l[5].region_name}`, l[5].region_id]); }
for (const [n, id] of regs.slice(0, 12)) {
  const out = [];
  for (const d of process.argv[2].split(' ')) {
    const h = await get(`${B}/list_c.php?${new URLSearchParams({ page: '1', keyword: '', s_type: 'provinces', s_id: String(id), date: d, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' })}`);
    const bl = h.split('<div class="course_list_x">').slice(1);
    out.push(`${d.slice(5)}: ${bl.length}곳/${bl.filter((b) => /class="price_num"/.test(b)).length}가격`);
  }
  console.log(n, out.join(' | '));
}
