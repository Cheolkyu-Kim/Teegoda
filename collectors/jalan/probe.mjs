// 자란골프 검색 화면 구조 확인(읽기만, 임시) 2: 가격 위치.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: await r.text() }; }
const j = await get('https://golf-jalan.net/search/?date=20261219&area=13');
const b = j.b.replace(/\s+/g, ' ');
console.log(j.s, b.length, (b.match(/[0-9,]+件/) || [])[0]);
const i = b.indexOf('jscCalendarCells');
const row = b.slice(i, b.indexOf('jscCalendarCells', i + 20));
console.log('ROW1 len', row.length, '\n', row.replace(/<svg[\s\S]*?<\/svg>/g, '[svg]').slice(0, 7000));
const yen = [...b.matchAll(/.{200}円.{80}/g)].slice(0, 8).map((m) => m[0]); console.log('YEN:\n' + yen.join('\n---\n'));
const club = b.indexOf('search-result_outer'); console.log('CLUB BLOCK:\n' + b.slice(club, club + 3000).replace(/<svg[\s\S]*?<\/svg>/g, ''));
