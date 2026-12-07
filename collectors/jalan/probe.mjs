// 자란골프 probe 4: 지역 조건·전체 건수.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: (await r.text()).replace(/\s+/g, ' ') }; }
for (const q of ['date=20261219&prefectureIds=13', 'date=20261219&areaIds=3', 'prefectureIds=13', 'date=20261219&searchYmdTypeAroundDays=0', 'date=20261219&pn=40', 'date=20270115']) {
  const r = await get(`https://golf-jalan.net/search/?${q}`);
  const c = r.b.match(/fs18">([0-9,]+件)/); const names = [...r.b.matchAll(/class="course_name[^>]*>([^<]+)/g)].map((m) => m[1]);
  const plans = (r.b.match(/jscCalendarCells/g) || []).length, dots = (r.b.match(/>●</g) || []).length;
  const cities = [...r.b.matchAll(/class="city">【([^】]+)/g)].map((m) => m[1]);
  console.log(q, r.s, r.b.length, c && c[1], 'clubs', names.length, 'plans', plans, 'dots', dots, names.slice(0, 3).join('/'), cities.slice(0, 5).join(','));
}
const s = await get('https://golf-jalan.net/search/?date=20261219');
const i = s.b.indexOf('prefectureIds'); console.log('PREF FORM:', s.b.slice(i - 300, i + 1500));
