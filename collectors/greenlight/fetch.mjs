// 그린라이트(www.greenlight.co.kr) 부킹 양도·골프 조인 목록 수집기.
// robots.txt 가 / 와 /pc/join 을 허용합니다. 로그인 없이 보이는 공개 목록만 읽고,
// 작성자 닉네임·프로필은 저장하지 않습니다. 요청 간격 3초, 403/429 면 우회하지 않고 멈춥니다.
// 목록 한 번에 여러 날짜가 들어 있어 하루 한 번만 돌리고, 결과는 날짜가 붙은 행으로 data/greenlight.json 에 남깁니다.
// 사용법: node collectors/greenlight/fetch.mjs [--max-pages 15]
import { writeFile, mkdir } from 'node:fs/promises';

const B = 'https://www.greenlight.co.kr';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const maxPages = Number(args['max-pages'] ?? Infinity);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
class Blocked extends Error {}
const text = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const fetchedAt = new Date().toISOString();
const now = new Date(Date.now() + 9 * 3600e3); // 한국 시간
const ymd = (m, d) => { let y = now.getUTCFullYear(); if (m < now.getUTCMonth() + 1 - 6) y++; return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };

async function get(p) {
  await sleep(3000);
  const r = await fetch(B + p, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`${p} HTTP ${r.status}`);
  if (!r.ok) throw new Error(`${p} HTTP ${r.status}`);
  return r.text();
}

const rows = [];
let stopped = null;
try {
  // 1) 부킹 양도: 골프장별 묶음(<details>) 안에 티타임 행
  const seen = new Set();
  for (let page = 1; page <= maxPages; page++) {
    const h = await get(`/pc/booking/index${page > 1 ? `?cur_page_num=${page}` : ''}`);
    let fresh = 0;
    for (const block of h.split('<details').slice(1)) {
      const name = text((block.match(/text-\[18px\] font-bold text-ink">([\s\S]*?)<\/span>/) || [])[1] || '');
      const region = text((block.match(/text-\[13px\] text-\[#89888D\]">([^<]*)/) || [])[1] || '');
      if (!name) continue;
      for (const item of block.split('<div class="flex items-center gap-3 pr-5').slice(1)) {
        const t = text(item.replace(/<span class="hidden[^"]*md:block">[\s\S]*?<\/span>/, '')); // 작성자 닉네임 칸 제외
        const m = t.match(/(\d{2})\.(\d{2})\([^)]\)\s*(\d{2}:\d{2})/);
        const price = Number(((t.match(/([\d,]{4,})원/) || [])[1] || '').replace(/,/g, ''));
        if (!m || !(price > 0)) continue;
        const key = `${name}|${m[0]}|${price}|${rows.length}`;
        if (seen.has(key)) continue;
        seen.add(key); fresh++;
        rows.push({
          source: 'greenlight', kind: 'transfer', courseName: name, region, playDate: ymd(+m[1], +m[2]), teeTime: m[3], priceKrw: price,
          players: Number((t.match(/(\d)인/) || [])[1]) || undefined, payment: (t.match(/현장결제|선결제|카드결제/) || [])[0],
          reserveUrl: `${B}/pc/booking/index`, fetchedAt,
        });
      }
    }
    console.log(`부킹 양도 ${page}쪽: ${fresh}건`);
    if (!fresh || !h.includes(`cur_page_num=${page + 1}`)) break;
  }
  // 2) 골프 조인(첫 화면에 보이는 것)
  const j = await get('/pc/join');
  let nj = 0;
  for (const a of j.split('<a href="/m/join/detail?join_id=').slice(1)) {
    const body = a.slice(0, a.indexOf('</a>'));
    if (!/>골프</.test(body)) continue;
    const name = text((body.match(/font-bold text-text-strong">([^<]*)/) || [])[1] || '');
    const region = text((body.match(/\((?:<!-- -->)?([^<)]+)(?:<!-- -->)?\)/) || [])[1] || '');
    const t = text(body);
    const m = t.match(/(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)\s*(\d{1,2}):(\d{2})/);
    const price = Number(((t.match(/([\d,]{4,})원/) || [])[1] || '').replace(/,/g, ''));
    if (!name || !m || !(price > 0)) continue;
    let hh = +m[4]; if (m[3] === '오후' && hh < 12) hh += 12; if (m[3] === '오전' && hh === 12) hh = 0;
    const slots = t.match(/(\d+)\/(\d+)\s*$/);
    nj++;
    rows.push({
      source: 'greenlight', kind: 'join', courseName: name, region, playDate: ymd(+m[1], +m[2]), teeTime: `${String(hh).padStart(2, '0')}:${m[5]}`, priceKrw: price,
      seats: slots ? Math.max(0, +slots[2] - +slots[1]) : undefined, reserveUrl: `${B}/pc/join`, fetchedAt,
    });
  }
  console.log(`골프 조인: ${nj}건`);
} catch (e) {
  if (!(e instanceof Blocked)) throw e;
  stopped = e.message;
  console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`);
}
await mkdir('data', { recursive: true });
await writeFile('data/greenlight.json', JSON.stringify(rows, null, 1));
const days = {}; for (const r of rows) days[r.playDate] = (days[r.playDate] || 0) + 1;
console.log(`완료: ${rows.length}건, 골프장 ${new Set(rows.map((r) => r.courseName)).size}곳`, days, stopped ? `(중단: ${stopped})` : '');
