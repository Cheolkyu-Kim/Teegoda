// 자란골프 probe 3: 검색 조건 이름, 달력 범위, 지역별 건수.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: (await r.text()).replace(/\s+/g, ' ') }; }
const j = await get('https://golf-jalan.net/search/?date=20261219');
console.log('inputs:', [...new Set([...j.b.matchAll(/name="([a-zA-Z_]+)"/g)].map((m) => m[1]))].join(' '));
console.log('selects/area hints:', [...new Set([...j.b.matchAll(/(pref|area|region)[A-Za-z]*=([0-9A-Za-z_,]+)/g)].map((m) => m[0]))].slice(0, 40).join(' '));
const th = j.b.indexOf('jscCalendarHeads'); console.log('HEAD:', j.b.slice(th, th + 2500).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
const top = await get('https://golf-jalan.net/');
console.log('top area links:', [...new Set([...top.b.matchAll(/href="([^"]*(?:search|area|pref)[^"]*)"/g)].map((m) => m[1]))].slice(0, 60).join(' | '));
for (const q of ['prefecture=13', 'pref=13', 'prefectureCd=13', 'areaCd=13']) { const r = await get(`https://golf-jalan.net/search/?date=20261219&${q}`); const c = r.b.match(/fs18">([0-9,]+件)/); const n = r.b.match(/class="course_name[^>]*>([^<]+)/); console.log(q, c && c[1], n && n[1]); }
