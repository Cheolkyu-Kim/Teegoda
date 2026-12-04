// 바이골프 한 골프장의 가격표 원문(서비스 아이콘 설명, 조건)을 로그로 확인합니다. 읽기만 합니다.
const [kw = 'Lotus Valley', date = '2026-12-14'] = process.argv.slice(2);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://www.baigolf.com';
const q = new URLSearchParams({ page: '1', keyword: kw, s_type: 'provinces', s_id: '7187', date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' });
const list = await (await fetch(`${B}/list_c.php?${q}`, { headers: H })).text();
const ids = [...new Set([...list.matchAll(/course\.php\?id=(\d+)/g)].map((m) => m[1]))];
console.log('ids', ids);
for (const id of ids.slice(0, 2)) {
  await new Promise((r) => setTimeout(r, 2500));
  const h = await (await fetch(`${B}/course.php?id=${id}&date=${date}&lan=ko_kr`, { headers: H })).text();
  const i = h.indexOf('table_project');
  const seg = (i > 0 ? h.slice(i - 200, i + 12000) : h.slice(0, 3000)).replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
  console.log('=== course', id, (h.match(/<title>([^<]*)/) || [])[1]);
  console.log(seg);
  const j = h.indexOf('table_project', i + 20);
  if (j > 0) console.log('--- 2nd table', h.slice(j, j + 6000).replace(/\s+/g, ' '));
}
