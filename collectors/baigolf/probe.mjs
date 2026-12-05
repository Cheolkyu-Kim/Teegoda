// 바이골프 골프장 화면이 부르는 공개 상품 조회(json.php?op=combo_search)로 같은 날 상품들의 조건을 나란히 비교합니다. 읽기만 합니다.
const [id = '8825', ...dates] = process.argv.slice(2);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const date of dates.length ? dates : ['2026-12-14', '2026-12-13']) {
  await sleep(2500);
  const j = await (await fetch(`${B}/json.php?op=combo_search`, { method: 'POST', headers: H, body: new URLSearchParams({ course_id: id, date, lan: 'ko_kr' }) })).json();
  console.log('DATE', date, 'items', j.list?.length, 'price', j.price);
  const L = j.list || [];
  for (const it of L) {
    const o = { ...it }; const ex = o.set_meal_explain; delete o.set_meal_explain;
    console.log('ITEM', JSON.stringify(o));
    console.log('EXPLAIN', it.id, JSON.stringify(ex));
  }
  if (L.length > 1) {
    const keys = new Set(L.flatMap(Object.keys));
    for (const k of keys) { const vals = L.map((x) => JSON.stringify(x[k])); if (new Set(vals).size > 1) console.log('DIFF', k, k === 'set_meal_explain' ? '(설명 다름)' : vals.join(' | ')); }
  }
}
