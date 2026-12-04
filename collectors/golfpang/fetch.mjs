// 골팡(www.golfpang.com) 부킹(양도 포함) 목록과 조인 목록에서 날짜별 티타임과 1인 그린피를 모읍니다.
// 로그인 없이 공개된 목록만 읽습니다. robots.txt에 금지 경로 없음. 요청 사이 3초, 403/429면 우회하지 않고 멈춥니다.
// 등록자 닉네임 등 개인 정보는 저장하지 않습니다.
// 사용법: node collectors/golfpang/fetch.mjs --date 2026-12-05 [--kind booking|join] [--max-pages 150] [--delay 3000]
//   --kind: booking(기본, 부킹 목록) 또는 join(조인 목록)
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('--date YYYY-MM-DD 가 필요합니다');
const BASE = 'https://www.golfpang.com';
const delay = Math.max(2000, Number(args.delay ?? 3000));
const kind = args.kind === 'join' ? 'join' : 'booking';
const maxPages = Number(args['max-pages'] ?? (kind === 'join' ? 80 : 150));
const until = Date.now() + Number(args['max-ms'] ?? Infinity); // 실시간 조회용 시간 제한: 넘으면 받은 것까지만 저장
// 지역 코드(골팡 화면의 지역 선택과 같은 값): 5 한강이남, 1 강북/경춘, 4 충청, 8 원주/영동, 16 영호남/제주(+sector2 3 영남, 6 호남, 7 제주)
const sector = args.sector ?? '', sector2 = args.sector2 ?? '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();
const strip = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function page(n) {
  await sleep(delay);
  const body = new URLSearchParams(kind === 'join'
    ? { pageNum: String(n), bkOrder: '', rd_date: date, ampm: '', sector, idx: '', notima: '', jitype1: '', cust_nick: '', clubname: '', sector2, cdOrder: '' }
    : { pageNum: String(n), bkOrder: '', rd_date: date, ampm: '', sector, idx: '', cust_nick: '', clubname: '', sector2, sector3: '', cdOrder: '' });
  const opts = {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', Referer: `${BASE}/web/round/${kind}_list.do`, 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf green-fee comparison)' },
    body,
  };
  let res;
  try {
    res = await fetch(`${BASE}/web/round/${kind}_tblList.do`, opts);
  } catch {
    // 연결이 끊기면 10초 쉬고 한 번만 다시 시도합니다.
    await sleep(10000);
    res = await fetch(`${BASE}/web/round/${kind}_tblList.do`, opts);
  }
  if (res.status === 403 || res.status === 429) { const e = new Error(`HTTP ${res.status}`); e.blocked = true; throw e; }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const rows = [];
let lastPage = 1;
let stopped = null;
try {
  for (let n = 1; n <= Math.min(lastPage, maxPages); n++) {
    if (Date.now() > until) { console.log('시간 제한으로 여기까지만 저장합니다'); break; }
    const html = await page(n);
    if (n === 1) lastPage = Math.max(1, ...[...html.matchAll(/goPage\((\d+)\)/g)].map((m) => Number(m[1])));
    else lastPage = Math.max(lastPage, ...[...html.matchAll(/goPage\((\d+)\)/g)].map((m) => Number(m[1])), n);
    let got = 0;
    for (const m of html.matchAll(/<tr id="tr_(\d+)"[^>]*>([\s\S]*?)<\/tr>/g)) {
      const tds = [...m[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((t) => strip(t[1]));
      // [지역, 날짜, 시간, 아이콘, 골프장, 홀, -, 그린피, 등록자, 캐디, 구분+인원, 조회]
      const [area, , time, , club, holes, , fee, , caddie, kindText] = tds;
      const price = Number((fee ?? '').replace(/[^\d]/g, ''));
      if (!club || !/^\d{1,2}:\d{2}$/.test(time ?? '') || !(price > 0)) continue;
      const people = (kindText ?? '').match(/(\d+)명/)?.[1];
      rows.push({
        source: 'golfpang', kind, joinId: m[1], courseName: club, region: area, playDate: date, teeTime: time.padStart(5, '0'),
        holes: Number((holes ?? '').replace(/\D/g, '')) || null, priceKrw: price, caddie: caddie || null,
        joinType: (kindText ?? '').replace(/\d+명/, '').trim() || null, seats: people ? Number(people) : null,
        reserveUrl: `${BASE}/web/round/${kind}_list.do`, fetchedAt,
      });
      got++;
    }
    console.log(`${n}/${lastPage} 페이지: ${got}건`);
    if (!got) break;
  }
} catch (e) {
  stopped = e.message;
  console.log(e.blocked ? `차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}` : `오류로 수집을 멈추고 지금까지 받은 것만 저장합니다: ${stopped}`);
}
await mkdir('data', { recursive: true });
const out = `data/golfpang-${kind}-${date}.json`;
await writeFile(out, JSON.stringify(rows, null, 1));
console.log(`골팡 ${kind === 'join' ? '조인' : '부킹'} ${rows.length}건 → ${out}${stopped ? ' (중간 차단)' : ''}`);
