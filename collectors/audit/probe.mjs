// 임시 확인 3: 골프T 나라별 목록 API와 베트남·필리핀 가격 응답.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u, init = {}) { await sleep(1300); try { const r = await fetch(u, { ...init, headers: { ...H, ...(init.headers || {}) } }); return { s: r.status, b: await r.text() }; } catch (e) { return { s: 'ERR', b: '' }; } }
for (const cc of ['TH', 'VN', 'PH', 'MY', 'ID', 'KH', 'LA', 'JP', 'CN', 'TW', 'GU', 'MP', 'SG', 'MM', 'KR', '']) {
  const r = await get(`https://golft.co.kr/api/golf-course?country=${cc}`);
  let j = null; try { j = JSON.parse(r.b); } catch {}
  const d = j?.data || [];
  console.log(`list ${cc || '(none)'} ${r.s} n=${d.length} cc=${[...new Set(d.map((x) => x.country_code))].join(',')} ids=${d.slice(0, 6).map((x) => x.id).join(',')} keys=${d[0] ? Object.keys(d[0]).join(',') : ''}`);
}
for (const [cc, id] of [['vn', 204], ['ph', 234], ['ph', 230]]) {
  const p = await get(`https://golft.co.kr/${cc}/course/${id}`); console.log(`page /${cc}/course/${id}`, p.s, p.b.length, (p.b.match(/name_kr/) || []).length);
  for (const date of ['2026-12-12', '2026-12-20']) { const r = await get('https://golft.co.kr/api/golf-course/price', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date }) }); console.log(`price ${id} ${date}`, r.s, r.b.slice(0, 700)); }
}
