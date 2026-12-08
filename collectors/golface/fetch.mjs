// Golface 高爾夫隨時訂(tickets.golface.com.tw, 대만) 날짜·시각별 골프 티켓 가격 수집기. 사이트에 올라온 모든 티켓(모든 골프장)을 받습니다.
// robots.txt 없음. 이용약관(平台服務條款)에 자동 수집·복제 금지 조항 없음(2026-12-07 확인).
// 로그인 없이 보이는 티켓 목록(/home/ticketList?p=쪽)만 읽습니다. 로그인·결제는 하지 않습니다.
// 티켓 한 칸 = 개장 날짜·시각 · 골프장 · 상품 이름 · 인원 · 포함 항목(桿弟=캐디, 球車=카트) · 원가 · 1인 최저가(대만 달러).
// 요청 간격 1.5초, 403/429 면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golface/fetch.mjs --dates "2026-12-10 2026-12-11" [--delay 1500] [--max-pages 40]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1500));
const maxPages = Number(args['max-pages'] ?? 500);
const B = 'https://tickets.golface.com.tw';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'zh-TW,en;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const text = (s = '') => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = (s) => (s ? Number(String(s).replace(/[^\d]/g, '')) || null : null);

async function get(url) {
  await sleep(delay);
  const r = await fetch(url, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${url}`);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r.text();
}

const want = new Set(dates);
const fetchedAt = new Date().toISOString();
const seen = new Set();
const rows = [];
let stopped = null, pages = 0, total = 0;
try {
  for (let p = 1; p <= maxPages; p++) {
    const html = await get(`${B}/home/ticketList?p=${p}`);
    pages = p;
    const items = html.split(/<div class="singleItem"/).slice(1);
    if (!items.length) break;
    let fresh = 0;
    for (const it of items) {
      const id = (it.match(/ticketInfo\/([A-Za-z0-9]+)/) || [])[1];
      const when = (it.match(/<div class="time">\s*(\d{4}-\d{2}-\d{2})\s*\([^)]*\)\s*(\d{1,2}:\d{2})/) || []);
      if (!id || !when[1] || seen.has(id)) continue;
      seen.add(id); fresh++; total++;
      if (!want.has(when[1])) continue;
      const course = text((it.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1]);
      const plan = text((it.match(/<h2>([\s\S]*?)<\/h2>/) || [])[1]);
      const ps = text((it.match(/<p>\s*([\d-]+人可成行)\s*<\/p>/) || [])[1]);
      const inc = text((it.match(/<p>\s*含([\s\S]*?)<\/p>/) || [])[1]);
      const list = num((it.match(/原價每人NT\$([\d,]+)/) || [])[1]);
      const price = num((it.match(/最低每人\s*NT\$([\d,]+)/) || [])[1]);
      const stock = text((it.match(/<div class="stock[^"]*">([\s\S]*?)<\/div>/) || [])[1]);
      if (!course || !price) continue;
      const [pmin, pmax] = (ps.match(/(\d+)(?:-(\d+))?/) || []).slice(1).map((x) => (x ? Number(x) : null));
      rows.push({
        source: 'golface', country: 'TW', courseName: course, playDate: when[1], teeTime: when[2].padStart(5, '0'), planName: plan,
        price, listPrice: list && list > price ? list : null, cur: 'TWD', caddie: /桿弟/.test(inc), cart: /球車/.test(inc), smartCart: /智慧球車/.test(inc),
        includes: inc || null, minPlayers: pmin || null, maxPlayers: pmax || pmin || null, stock: stock || null,
        reserveUrl: `${B}/home/ticketInfo/${id}`, fetchedAt,
      });
    }
    if (!fresh) break; // 마지막 쪽을 넘으면 같은 목록이 다시 나옵니다.
  }
} catch (e) {
  stopped = e instanceof Blocked ? `차단 응답으로 멈춤: ${e.message}` : `오류로 멈춤: ${e.message}`;
  console.log(stopped);
}
console.log(`티켓 목록 ${pages}쪽, 티켓 ${total}개`);
await mkdir('data', { recursive: true });
for (const date of dates) {
  const r = rows.filter((x) => x.playDate === date);
  await writeFile(`data/golface-${date}.json`, JSON.stringify(r, null, 1));
  console.log(`${date}: 골프장 ${new Set(r.map((x) => x.courseName)).size}곳, 티켓 ${r.length}건 → data/golface-${date}.json${stopped ? ' (' + stopped + ')' : ''}`);
}
