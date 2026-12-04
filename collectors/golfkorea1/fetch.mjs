// 골프코리아1(golfkorea1.co.kr) 실시간 부킹 티타임 수집기.
// 골프코리아1은 여러 부킹 매니저 사이트(유골프투어·미골프·라온골프 등)가 함께 쓰는 "부킹 채널" 솔루션 위에 있고, 같은 티타임 목록을 보여 줍니다.
// 로그인 없이 보이는 "티타임 검색" 화면이 부르는 목록(POST /web/teetimeSearchAjax.php)만 읽습니다. 예약·로그인은 하지 않습니다.
// robots.txt 없음(404). 약관에 회원 대상 "정보 복제·제3자 제공·상업적 이용 금지" 조항이 있어 노란색 등급이며, 사용자 결정으로 넣었습니다(2026-12-04).
// 사이트가 오늘부터 14일까지만 보여 줘서 그 뒤 날짜는 빈 파일을 남깁니다. 요청 간격 2초, 403/429 면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golfkorea1/fetch.mjs --date 2026-12-08 [--max-pages 30]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2000));
const maxPages = Number(args['max-pages'] ?? 30);
const B = 'https://www.golfkorea1.co.kr';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (s = '') => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const body = (p) => new URLSearchParams({ app: 'N', page: String(p), sort: 'time', order: 'asc', startDate: date, endDate: date, keyword: '', dayGubun: '', minTime: '', maxTime: '', minPrice: '', maxPrice: '', hole: '', nmUse: '', rows: '100' });

const rows = [];
const seen = new Set();
let stopped = null;
const fetchedAt = new Date().toISOString();
try {
  for (let p = 1; p <= maxPages; p++) {
    await sleep(delay);
    const r = await fetch(`${B}/web/teetimeSearchAjax.php`, { method: 'POST', headers: H, body: body(p) });
    if (r.status === 403 || r.status === 429) throw new Error(`HTTP ${r.status}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const html = await r.text();
    const trs = html.match(/<tr class="ts-[a-z]+-row">[\s\S]*?<\/tr>/g) || [];
    let fresh = 0;
    for (const tr of trs) {
      const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      if (td.length < 7) continue;
      const clubId = (tr.match(/clubId=(\d+)/) || [])[1];
      const [, region, name, course, time, priceRaw, desc] = td.map(text);
      const price = Number(priceRaw.replace(/[^\d]/g, ''));
      const m = time.match(/^(\d{1,2}):(\d{2})/);
      if (!name || !m || !(price > 0)) continue; // "골프장 공지가"처럼 금액이 없는 줄은 뺍니다.
      const key = `${clubId}|${course}|${time}|${price}`;
      if (seen.has(key)) continue;
      seen.add(key);
      fresh++;
      const pmin = Number((desc.match(/(\d)인\s*(필수|이상)/) || [])[1]) || undefined;
      const note = desc.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
      rows.push({
        source: 'golfkorea1', courseId: clubId || null, courseName: name, region: region || null, courseLayout: course || null,
        playDate: date, teeTime: `${m[1].padStart(2, '0')}:${m[2]}`, priceKrw: price, ...(pmin ? { minPlayers: pmin } : {}), ...(note ? { note } : {}),
        reserveUrl: clubId ? `${B}/web/bookingClubCalendar.php?clubId=${clubId}` : `${B}/web/teetimeSearch.php`, fetchedAt,
      });
    }
    if (!fresh || trs.length < 100) break;
  }
} catch (e) {
  stopped = [e.message, e.cause?.code, e.cause?.message].filter(Boolean).join(' / ');
  console.log(`골프코리아1 수집 중단: ${stopped}`);
}
await mkdir('data', { recursive: true });
await writeFile(`data/golfkorea1-${date}.json`, JSON.stringify(rows, null, 1));
console.log(`${date}: 골프코리아1 티타임 ${rows.length}건, 골프장 ${new Set(rows.map((r) => r.courseName)).size}곳${stopped ? ' (중단됨)' : ''}`);
