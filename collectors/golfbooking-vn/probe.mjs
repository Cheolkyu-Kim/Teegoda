// 골프딕 골프장별 안내(notes)와 슬롯에 국적(태국인 전용 등) 조건이 있는지 확인(읽기만, 저장 없음).
const date = process.argv[2] || '2026-12-12';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', Accept: 'application/json', Referer: 'https://golfdigg.com/' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sm = await (await fetch('https://golfdigg.com/sitemap-courses.xml', { headers: H })).text();
const slugs = [...sm.matchAll(/<loc>[^<]*\/courses\/([^<\/]+)<\/loc>/g)].map((m) => m[1]);
console.log('courses', slugs.length);
let n = 0;
for (const slug of slugs.slice(0, 60)) {
  await sleep(900);
  const h = (await (await fetch(`https://golfdigg.com/en/courses/${slug}`, { headers: H })).text()).replace(/\\"/g, '"');
  const id = (h.match(/"courseId":"([0-9a-f]{24})"/) || h.match(/"id":"([0-9a-f]{24})"/) || [])[1];
  const hint = [...h.matchAll(/.{0,80}(Thai (?:national|citizen|only|people)|for Thai|Thais only|foreigner|non-Thai|ชาวไทย|คนไทย|ต่างชาติ).{0,80}/gi)].map((m) => m[0]).slice(0, 2);
  if (!id) continue;
  await sleep(900);
  const t = await (await fetch(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=${id}&date=${date}`, { headers: H })).text();
  let notes = '';
  try { const j = JSON.parse(t); notes = JSON.stringify(j.model?.notes || []); } catch {}
  const flag = /thai|ไทย|foreign|ต่างชาติ|national/i.test(t);
  if (hint.length || notes !== '[]' || flag) { console.log('##', slug, 'notes', notes.slice(0, 600)); hint.forEach((x) => console.log('   page:', x)); if (flag) console.log('   slots mention:', (t.match(/.{0,120}(thai|ไทย|foreign|ต่างชาติ|national).{0,120}/i) || [''])[0]); }
  n++;
}
console.log('checked', n);
