// 골프랜드(golfland.co.kr) 부킹프라자 양도·조인 목록 수집기.
// 부킹프라자는 여러 부킹 매니저가 양도·조인 티를 올리는 공개 게시판입니다. 로그인 없이 날짜별 목록이 보입니다.
// robots.txt 없음(404), 이용약관에 자동 수집·정보 복제 금지 조항 없음(2026-12-04 확인).
// 목록 화면(bookingMain.php)만 읽고, 글쓴이 닉네임·연락처·조회수는 저장하지 않습니다. 상세 글·로그인·예약은 하지 않습니다.
// 요청 간격 2초, 403/429 면 우회하지 않고 멈춥니다.
// 접속 실패(fetch failed·시간 초과)나 5xx 는 일시적인 경우가 많아 15초·45초·90초 쉬고 다시 시도합니다(403/429 는 재시도 안 함).
// 그래도 실패해 한 건도 못 받으면 빈 파일을 쓰지 않아서, 사이트에는 지난 수집분이 그대로 남습니다(scripts/keep-previous.sh).
// 사용법: node collectors/golfland/fetch.mjs --date 2026-12-08 [--max-pages 60] [--delay 2000]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2000));
const maxPages = Number(args['max-pages'] ?? Infinity);
const B = 'https://www.golfland.co.kr';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (s = '') => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const RETRY = [15000, 45000, 90000];
async function get(url) {
  for (let i = 0; ; i++) {
    let why;
    try {
      const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(30000) });
      if (r.status === 403 || r.status === 429) throw Object.assign(new Error(`HTTP ${r.status}`), { final: true });
      if (r.ok) return r;
      if (r.status < 500) throw Object.assign(new Error(`HTTP ${r.status}`), { final: true });
      why = `HTTP ${r.status}`;
    } catch (e) {
      if (e.final) throw e;
      why = `${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ''}`;
    }
    if (i >= RETRY.length) throw new Error(`${why}, ${RETRY.length}번 다시 시도해도 실패`);
    console.log(`골프랜드 접속 실패: ${why} → ${RETRY[i] / 1000}초 뒤 다시 시도 (${i + 1}/${RETRY.length})`);
    await sleep(RETRY[i] + Math.floor(Math.random() * 5000));
  }
}
const listUrl = (p) => `${B}/web/booking/bookingMain.php?${new URLSearchParams({ bookingType: '0', tourType: '0', locationCode: '', locationCD: '', searchDate: date, orderType: '', order: '', golfNumber: '', rowPerPage: '100', isMine: '', cpage: String(p) })}`;

const rows = [];
const seen = new Set();
let stopped = null;
const fetchedAt = new Date().toISOString();
const [, mm, dd] = date.split('-');
try {
  for (let p = 1; p <= maxPages; p++) {
    await sleep(delay);
    const r = await get(listUrl(p));
    const html = await r.text();
    let fresh = 0;
    for (const tr of html.split(/<tr[\s>]/).slice(1)) {
      const no = (tr.match(/class="jViewBooking" _no="(\d+)"/) || [])[1];
      if (!no || seen.has(no)) continue;
      seen.add(no);
      fresh++;
      // 칸 순서: 지역 · 구분 · 티업일 · 시간 · 골프장명 · 그린피 · 초대 인원 · 캐디 · 포함사항 · (등록자 · 조회수 — 저장 안 함)
      const td = [...tr.matchAll(/<td[^>]*class="jViewBooking"[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]));
      const [region, kindRaw, day, time, name, priceRaw, invite, caddie, incl] = td;
      if (!name || !day?.startsWith(`${mm}/${dd}`)) continue;
      if (/1박/.test(kindRaw)) continue; // 1박 2일 묶음은 한 라운드 가격이 아니라서 뺍니다.
      const price = Number(String(priceRaw || '').replace(/[^\d]/g, ''));
      const m = (time || '').match(/^(\d{1,2}):(\d{2})/);
      if (!(price > 0) || !m) continue;
      const join = /조인/.test(kindRaw);
      const seats = Number(((invite || '').match(/(\d+)\s*$/) || [])[1]) || undefined;
      const tags = [/긴급/.test(kindRaw) ? '긴급' : null, /야간/.test(kindRaw) ? '야간' : null, join && invite && !/^\d+$/.test(invite) ? invite.replace(/\s*\d+$/, '') : null, caddie || null, incl || null].filter(Boolean);
      rows.push({
        source: 'golfland', kind: join ? 'join' : 'transfer', joinType: join ? '조인' : '양도', courseName: name, region: region || null,
        playDate: date, teeTime: `${m[1].padStart(2, '0')}:${m[2]}`, priceKrw: price, ...(join && seats ? { seats } : {}),
        ...(tags.length ? { note: tags.join(' · ') } : {}),
        reserveUrl: `${B}/web/booking/bookingMain.php?searchDate=${date}`, fetchedAt,
      });
    }
    if (!fresh) break;
  }
} catch (e) {
  stopped = e.message;
  console.log(`골프랜드 수집 중단: ${stopped}`);
}
await mkdir('data', { recursive: true });
if (stopped && !rows.length) {
  console.log(`${date}: 골프랜드를 받지 못해 파일을 쓰지 않아요 (사이트는 지난 수집분 유지)`);
  process.exit(0);
}
await writeFile(`data/golfland-${date}.json`, JSON.stringify(rows, null, 1));
console.log(`${date}: 골프랜드 양도·조인 ${rows.length}건, 골프장 ${new Set(rows.map((r) => r.courseName)).size}곳${stopped ? ' (중단됨)' : ''}`);
