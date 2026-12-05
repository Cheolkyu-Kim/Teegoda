// 바이골프 로터스밸리(8825) 두 상품(combo) 차이 확인. 공개 화면과 화면이 부르는 공개 조회만 읽습니다(로그인·예약 없음).
const [id = '8825', date = '2026-12-14'] = process.argv.slice(2);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const h = await (await fetch(`${B}/course.php?id=${id}&date=${date}`, { headers: H })).text();
const k = h.indexOf('json.php?op=combo_search');
console.log('SEARCHJS', h.slice(k - 2500, k + 2500).replace(/\s+/g, ' '));
const k2 = h.indexOf('course_price.php');
console.log('PRICEJS', h.slice(k2 - 800, k2 + 1200).replace(/\s+/g, ' '));
const v = h.indexOf('courseData');
console.log('COURSEDATA', h.slice(v - 300, v + 1500).replace(/\s+/g, ' '));
const row = h.indexOf('118511262');
console.log('ROWHTML', h.slice(row - 3500, row + 3000).replace(/\s+/g, ' '));
await sleep(2500);
for (const [u, body] of [[`course_price.php?id=${id}`, null], [`json.php?op=combo_search`, new URLSearchParams({ course_id: id, date, time: '', lan: 'ko_kr' })]]) {
  try {
    const r = await fetch(`${B}/${u}`, body ? { method: 'POST', headers: { ...H, 'Content-Type': 'application/x-www-form-urlencoded' }, body } : { headers: H });
    console.log('API', u, r.status, (await r.text()).replace(/\s+/g, ' ').slice(0, 5000));
  } catch (e) { console.log('API', u, e.message); }
  await sleep(2500);
}
