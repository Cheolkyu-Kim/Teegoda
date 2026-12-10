// 내국인/외국인 요금 구분 확인(읽기만, 저장 없음) 5차: popupHotdeal 응답, 바이골프 목록의 회원 전용 특가 표시.
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const grab = async (u, init = {}) => { await sleep(1300); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return await r.text(); } catch (e) { console.log('FAIL', u, e.message); return ''; } };
const B = 'https://golfbooking.com.vn';
const call = async (a) => {
  const q = new URLSearchParams({ module: 'courses', view: 'hotdeals', task: 'popupHotdeal', raw: '1', time: a[0], live: a[1], idTeetime: a[2], idCourse: a[3], special_rate_weekday: a[4], public_rate_weekday: a[5], foreign_rate: a[6], date_cart: a[7], promotion: a[8], type: a[9], discount: a[10], discount2: a[11], other_promotion: a[12], service_fix_name: a[13], lang: 'kr', is_foreign: '0', use_api_data: a[15] || '0', cms_hole: a[18] || '' });
  const t = await grab(`${B}/index.php?${q}`, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  console.log('RESP len', t.length);
  console.log(t.replace(/\s+/g, ' ').slice(0, 7000));
};
console.log('##### 바나힐 10:56');
await call(['10:56', '0', '1511', '36', '3300000', '5000000', '0', date, '', '0', '0', '0', '', 'Green Fee & Caddie Fee & 1/2 Buggy', '1-4', '0', '0', '1-4', '18 lỗ']);
// 외국인가가 따로 있는 골프장 하나도 비교
const list = await grab(`${B}/danh-sach-san-golf`);
const urls = [...new Set([...list.matchAll(/href=["'](?:https:\/\/golfbooking\.com\.vn)?(\/[a-z0-9-]*-sf\d+)["']/g)].map((m) => m[1]))].slice(0, 12);
let done = 0;
for (const u of urls) {
  const html = await grab(`${B}${u}?datetime=${date}&lang=kr`);
  for (const m of html.matchAll(/orderHotdeal\(([\s\S]*?)\)\s*"/g)) {
    const a = [...m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').matchAll(/"((?:\\.|[^"])*)"/g)].map((x) => x[1].replace(/\\\//g, '/'));
    if (Number(a[6]) > 0 && a[6] !== a[4]) { console.log('##### 외국인가 있음', u, a.slice(0, 8).join(',')); await call(a); done++; break; }
  }
  if (done >= 1) break;
}
console.log('##### 바이골프 다낭 목록');
const BG = 'https://www.baigolf.com';
const home = await grab(`${BG}/list_c.php?lan=ko_kr`);
const pj = JSON.parse(home.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]);/)[1]);
const dn = pj.flatMap((a) => a.area_list || []).find((r) => /다낭/.test(r.region_name));
console.log('다낭', dn && dn.region_id);
const lp = await grab(`${BG}/list_c.php?${new URLSearchParams({ page: '1', keyword: '', s_type: 'provinces', s_id: String(dn.region_id), date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' })}`);
const blk = lp.split('<div class="course_list_x">').find((b) => /course\.php\?id=17854/.test(b)) || '';
const table = (blk.match(/<table class="table_project">([\s\S]*?)<\/table>/) || [])[1] || '';
console.log('TABLE', table.replace(/\s+/g, ' ').slice(0, 9000));
