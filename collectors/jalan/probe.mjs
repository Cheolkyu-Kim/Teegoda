// 자란골프 검색 화면 구조 확인(읽기만, 임시).
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: await r.text() }; }
const j = await get('https://golf-jalan.net/search/?date=20261219&area=01');
console.log(j.s, j.u, j.b.length);
const rows = j.b.split('class="jscCalendarCells"');
console.log('rows', rows.length - 1);
const r1 = rows[1] || ''; const k = r1.indexOf('col-planicon-wrap');
console.log('ROW1 tail:\n' + r1.slice(k + 2500, k + 9000).replace(/\s+/g, ' '));
const club = [...new Set([...j.b.matchAll(/data-club-cd="(gc\d+)"/g)].map((m) => m[1]))]; console.log('clubs', club.length, club.slice(0, 20));
const i = j.b.indexOf(club[0]); const before = j.b.lastIndexOf('<h2', i); console.log('club header:\n' + j.b.slice(Math.max(0, i - 4000), i).replace(/\s+/g, ' ').slice(-2500));
console.log('paging:', [...new Set([...j.b.matchAll(/href="([^"]*(?:page|pageNo|offset)[^"]*)"/gi)].map((m) => m[1]))].slice(0, 10));
console.log('count text:', (j.b.match(/[0-9,]+\s*件/g) || []).slice(0, 5));
const a = await get('https://golf-jalan.net/search/?date=20261219');
console.log('no area', a.s, a.u, (a.b.match(/[0-9,]+\s*件/g) || []).slice(0, 5), [...new Set([...a.b.matchAll(/area=(\d+)/g)].map((m) => m[1]))].join(','));
const rb = await get('https://golf-jalan.net/robots.txt'); console.log('robots:\n' + rb.b.slice(0, 1500));
