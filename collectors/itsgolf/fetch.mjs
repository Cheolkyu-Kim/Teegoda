// 이츠골프(www.itsgolf.co.kr) 할인부킹(대부분 양도)·조인플라자 목록 수집기.
// 로그인 없이 공개된 목록 표(골프장·티업 시간·분류·1인 적용가·안내)만 읽습니다. robots.txt 에 막는 경로 없음(2027-01-01 확인).
// 요청 사이 2.5초, 403/429 면 우회하지 않고 멈춥니다. 등록자 정보(아이디·연락처)는 읽지도 저장하지도 않습니다.
// 사용법: node collectors/itsgolf/fetch.mjs --date 2026-12-08 [--delay 2500] [--max-pages 40]
import { writeFile, mkdir } from 'node:fs/promises';
import { listRows, askedDate } from './page.mjs';

const B = 'https://www.itsgolf.co.kr';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2500));
const maxPages = Number(args['max-pages'] ?? Infinity);
const until = Date.now() + Number(args['max-ms'] ?? Infinity); // 실시간 조회용 시간 제한: 넘으면 받은 것까지만 저장
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
class Blocked extends Error {}
const text = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const [, mm, dd] = date.split('-');
const fetchedAt = new Date().toISOString();

async function page(path, n) {
  await sleep(delay);
  // 2027-01-01 사이트 개편: 검색이 POST 폼에서 주소의 값(dtStart·dtEnd)으로 바뀌었습니다.
  const q = new URLSearchParams({ searchState: '00', searchGolfId: '0', dtStart: date, dtEnd: date, sort: 'teeupDate', dir: 'ASC', currentPage: String(n) });
  const r = await fetch(`${B}${path}?${q}`, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`${path} HTTP ${r.status}`);
  if (!r.ok) throw new Error(`${path} HTTP ${r.status}`);
  const html = await r.text();
  // 날짜를 못 알아들은 화면이면(또 개편됐을 때) 0건으로 넘기지 않고 실패로 알립니다.
  if (askedDate(html) !== date) throw new Error(`${path} 화면 구조가 바뀐 것 같아요: 요청 ${date}, 화면 ${askedDate(html) ?? '날짜 없음'}`);
  return html;
}

const rows = [];
let stopped = null;
try {
  for (const [path, list] of [['/time/time.getTimeList', '할인부킹'], ['/join/join.getJoinList', '조인플라자']]) {
    const seen = new Set();
    const n0 = rows.length;
    for (let n = 1; n <= maxPages && Date.now() < until; n++) {
      const html = await page(path, n);
      const trs = listRows(html);
      let fresh = 0;
      for (const [seq, body] of trs) {
        if (seen.has(seq)) continue;
        seen.add(seq);
        fresh++;
        const td = [...body.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
        if (td.length < 6) continue;
        if (!text(td[0]).startsWith(`${mm}/${dd}`)) continue;
        const area = (td[1].match(/\[([^\]]+)\]/) || [])[1] ?? '';
        const name = text(td[1]).replace(/\[[^\]]+\]/, '').trim();
        const kind = text(td[3]);
        const price = Number(text(td[4]).replace(/[^\d]/g, ''));
        if (!name || /비공개/.test(name) || !(price > 0)) continue;
        if (list === '조인플라자' && kind !== '조인') continue; // 조인플라자의 양도는 할인부킹 목록과 같은 항목
        rows.push({
          source: 'itsgolf', list, kind: kind === '조인' ? 'join' : 'booking', joinType: kind, courseName: name, region: area,
          playDate: date, teeTime: text(td[2]), priceKrw: price,
          note: text(td[5]).replace(/\[전화예약\]\s*/, '').slice(0, 30), phoneOnly: /전화예약/.test(td[5]) || undefined,
          reserveUrl: `${B}${path}`, fetchedAt,
        });
      }
      if (!fresh) break;
    }
    console.log(`${list}: ${rows.length - n0}건`);
  }
} catch (e) {
  if (!(e instanceof Blocked)) throw e;
  stopped = e.message;
  console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`);
}
await mkdir('data', { recursive: true });
await writeFile(`data/itsgolf-${date}.json`, JSON.stringify(rows, null, 1));
console.log(`완료: ${rows.length}건${stopped ? ` (중단: ${stopped})` : ''}`);
