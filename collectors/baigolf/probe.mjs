// 바이골프 로터스밸리(8825) 두 상품(combo) 차이 확인: 골프장 화면 원문에서 상품 번호 주변, 상품 설명, 공개 조회 주소를 로그로 봅니다. 읽기만 합니다.
const [id = '8825', date = '2026-12-14', ...combos] = process.argv.slice(2);
const C = combos.length ? combos : ['118511262', '105926126'];
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const robots = await (await fetch(`${B}/robots.txt`, { headers: H })).text();
console.log('ROBOTS', robots.replace(/\s+/g, ' ').slice(0, 500));
const h = await (await fetch(`${B}/course.php?id=${id}&date=${date}`, { headers: H })).text();
console.log('LEN', h.length);
for (const c of C) {
  let i = -1, n = 0;
  while ((i = h.indexOf(c, i + 1)) >= 0 && n++ < 5) console.log('CTX', c, h.slice(Math.max(0, i - 2500), i + 800).replace(/\s+/g, ' '));
}
// 상품 설명·안내 문구가 있는 곳
for (const kw of ['combo', 'remark', 'notice', '안내', '포함', '불포함', '주의', 'desc', 'ajax', '.php?']) {
  const m = [...h.matchAll(new RegExp(`.{0,120}${kw.replace(/[.?]/g, '\\$&')}.{0,200}`, 'g'))].map((x) => x[0].replace(/\s+/g, ' '));
  console.log('KW', kw, m.length, JSON.stringify([...new Set(m)].slice(0, 12)));
}
// 다른 날짜(평일/주말)에도 두 상품이 같이 나오는지
for (const d of ['2026-12-12', '2026-12-15', '2026-12-19']) {
  await sleep(2500);
  const x = await (await fetch(`${B}/course.php?id=${id}&date=${d}`, { headers: H })).text();
  const rows = [...x.matchAll(/combo=(\d+)/g)].map((m) => m[1]);
  const prices = [...x.matchAll(/price_num[^>]*>\s*([\d,.]+)/g)].map((m) => m[1]);
  console.log('DATE', d, JSON.stringify(rows), JSON.stringify(prices.slice(0, 12)));
}
