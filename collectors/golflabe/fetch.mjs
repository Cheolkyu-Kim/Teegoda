// 골프라베(golflabe.com) 부킹 게시판 양도·조인 수집기. 대구·경북·경주·부산 쪽 티가 많습니다.
// robots.txt 없음(404), 이용약관에 자동 수집·정보 복제 금지 조항 없음(2026-12-04 확인).
// 로그인 없이 보이는 날짜별 목록(board.php?bo_table=booking, 티업 날짜 검색)만 읽고, 글쓴이 정보·연락처는 저장하지 않습니다.
// 그린피는 만 원 단위로 적혀 있어(예: "그린피 : 12") 원으로 바꿉니다. 요청 간격 2초, 403/429 면 멈춥니다.
// 사용법: node collectors/golflabe/fetch.mjs --date 2026-12-08 [--max-pages 15]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2000));
const maxPages = Number(args['max-pages'] ?? 15);
const B = 'http://golflabe.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (s = '') => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const [, mm, dd] = date.split('-');
const listUrl = (p) => `${B}/gnu/bbs/board.php?${new URLSearchParams({ bo_table: 'booking', sop: 'and', sfl: 'wr_2', stx: date, page: String(p) })}`;

const rows = [];
const seen = new Set();
let stopped = null;
const fetchedAt = new Date().toISOString();
try {
  for (let p = 1; p <= maxPages; p++) {
    await sleep(delay);
    const r = await fetch(listUrl(p), { headers: H });
    if (r.status === 403 || r.status === 429) throw new Error(`HTTP ${r.status}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const html = await r.text();
    const parts = html.split('class="tdate"');
    let fresh = 0;
    for (let i = 1; i < parts.length; i++) {
      const pre = parts[i - 1].slice(-2000).replace(/<!--[\s\S]*?-->/g, '');
      const title = text(([...pre.matchAll(/<p style="font-size:18px;font-weight:bold;">([\s\S]*?)<\/p>/g)].pop() || [])[1] || '');
      const t = parts[i].slice(0, 1500);
      const time = (t.match(/<strong[^>]*>(\d{1,2}):(\d{2})<\/strong>/) || []).slice(1);
      const day = (t.match(/(\d{2})\/(\d{2})\s*\(/) || []).slice(1);
      const man = Number((t.match(/그린피 : ([\d.]+)/) || [])[1]);
      const type = text((t.match(/<p>([^<]*)<\/p>/) || [])[1] || '');
      if (!title || time.length < 2 || day[0] !== mm || day[1] !== dd || !(man > 0)) continue;
      const name = title.split('#')[0].trim();
      const tags = (title.match(/#[^#\s]+/g) || []).map((x) => x.slice(1));
      const teeTime = `${time[0].padStart(2, '0')}:${time[1]}`;
      const key = `${name}|${teeTime}|${man}`;
      if (seen.has(key)) continue;
      seen.add(key);
      fresh++;
      rows.push({
        source: 'golflabe', kind: 'transfer', joinType: '양도', courseName: name, region: null, playDate: date, teeTime,
        priceKrw: Math.round(man * 10000), note: [type || null, ...tags].filter(Boolean).join(' · ') || undefined,
        reserveUrl: `${B}/gnu/bbs/board.php?bo_table=booking`, fetchedAt,
      });
    }
    if (!fresh) break;
  }
} catch (e) {
  stopped = e.message;
  console.log(`골프라베 수집 중단: ${stopped}`);
}
await mkdir('data', { recursive: true });
await writeFile(`data/golflabe-${date}.json`, JSON.stringify(rows, null, 1));
console.log(`${date}: 골프라베 양도 ${rows.length}건, 골프장 ${new Set(rows.map((r) => r.courseName)).size}곳${stopped ? ' (중단됨)' : ''}`);
