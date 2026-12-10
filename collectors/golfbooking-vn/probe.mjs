// 바이골프 목록 화면에서 가격 칸 모양별 분포 확인(읽기만, 저장 없음) 7차. 회원 전용 특가 구분용.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u) => { await sleep(1300); try { return await (await fetch(u, { headers: H })).text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const BG = 'https://www.baigolf.com';
const home = await grab(`${BG}/list_c.php?lan=ko_kr`);
const pj = JSON.parse(home.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]);/)[1]);
const regs = pj.flatMap((a) => (a.area_list || []).map((r) => ({ ...r, area: a.area_name })));
const want = ['다낭', '파타야', '방콕', '치앙마이', '푸켓', '호치민', '하노이', '쿠알라룸푸르', '말라카', '오키나와', '하이난', '세부', '발리', '조호르'];
const pick = [...regs.filter((r) => want.some((w) => r.region_name.includes(w))), { region_id: 7187, region_name: '태국', area: '?' }];
const sig = {}; const ex = {};
for (const rg of pick.slice(0, 16)) {
  const lp = await grab(`${BG}/list_c.php?${new URLSearchParams({ page: '1', keyword: '', s_type: 'provinces', s_id: String(rg.region_id), date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' })}`);
  for (const b of lp.split('<div class="course_list_x">').slice(1)) {
    const id = (b.match(/course\.php\?id=(\d+)/) || [])[1];
    const name = ((b.match(/<p class="course_title_en">([\s\S]*?)<\/p>/) || [])[1] || '').trim();
    const table = (b.match(/<table class="table_project">([\s\S]*?)<\/table>/) || [])[1] || '';
    for (const tr of table.split(/<tr[\s>]/).slice(1)) {
      const pb = ((tr.match(/<td class="price_box">([\s\S]*?)<\/td>/) || [])[1] || '').replace(/<!--[\s\S]*?-->/g, '');
      if (!pb) continue;
      const s = [/member-tag-mini/.test(pb) ? 'M' : '-', /line_thr/.test(pb) ? 'L' : '-', /bcc_reduce_tag/.test(pb) ? 'B' : '-', /≈/.test(pb) ? '≈' : '-', /point|포인트/.test(pb) ? 'P' : '-', /special|hot|tag/.test(pb.replace(/member-tag-mini|discount-price-tag|bcc_reduce_tag/g, '')) ? 'T' : '-'].join('');
      const k = `${rg.region_name}|${s}`; sig[k] = (sig[k] || 0) + 1;
      const book = (tr.match(/<a href="([^"]*combo=[^"]*)"[^>]*class="book_a"[^>]*>/) || [])[0] || '';
      if (!ex[s] || ex[s].length < 3) (ex[s] = ex[s] || []).push(`${rg.region_name} ${id} ${name} | ${pb.replace(/\s+/g, ' ').slice(0, 600)} | ${book}`);
    }
  }
}
console.log(JSON.stringify(sig, null, 1));
for (const [s, l] of Object.entries(ex)) { console.log('=====', s); l.forEach((x) => console.log(x)); }
