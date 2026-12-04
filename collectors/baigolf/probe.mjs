// 바이골프에서 이름에 키워드가 든 골프장의 가격표 원문(서비스 아이콘 설명, 조건)을 로그로 확인합니다. 읽기만 합니다.
const [kw = '로터스', date = '2026-12-14'] = process.argv.slice(2);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let found = null;
for (let n = 1; n <= 20 && !found; n++) {
  await sleep(2000);
  const q = new URLSearchParams({ page: String(n), keyword: '', s_type: 'provinces', s_id: '7187', date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' });
  const html = await (await fetch(`${B}/list_c.php?${q}`, { headers: H })).text();
  for (const b of html.split('<div class="course_list_x">').slice(1)) {
    const t = (b.match(/<p class="course_title">([\s\S]*?)<\/p>/) || [])[1] || '';
    if (t.includes(kw) || /lotus/i.test(b.slice(0, 3000))) { found = b; console.log('page', n, t.trim()); break; }
  }
}
if (!found) { console.log('not found'); process.exit(0); }
const table = (found.match(/<table class="table_project">([\s\S]*?)<\/table>/) || [])[1] || '';
for (const tr of table.split(/<tr[\s>]/).slice(1)) console.log('ROW', tr.replace(/\s+/g, ' ').slice(0, 4000));
const id = (found.match(/course\.php\?id=(\d+)/) || [])[1];
await sleep(2500);
const h = await (await fetch(`${B}/course.php?id=${id}&date=${date}`, { headers: H })).text();
const titles = [...new Set([...h.matchAll(/title="([^"]{2,80})"/g)].map((m) => m[1]))];
console.log('TITLES', JSON.stringify(titles));
const tips = [...h.matchAll(/(data-(?:content|tip|title|original-title)|tips?)="([^"]{5,400})"/g)].map((m) => m[2]);
console.log('TIPS', JSON.stringify([...new Set(tips)].slice(0, 30)));
const k = h.indexOf('990');
console.log('AROUND990', h.slice(Math.max(0, k - 3000), k + 1500).replace(/\s+/g, ' '));
