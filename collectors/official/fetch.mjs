// 골프장 공식 홈페이지에서 로그인 없이 공개된 티타임·그린피를 수집합니다.
// 골프장마다 예약 화면이 달라서, 골프장(또는 같은 시스템을 쓰는 그룹)마다 어댑터를 하나씩 둡니다.
// 원칙: 로그인 없이 누구나 보는 화면이 부르는 공개 주소만, 느린 속도로 읽습니다. 로그인·차단 우회는 하지 않습니다.
// 사용법: node collectors/official/fetch.mjs --date 2026-12-05 [--only seowon] [--delay 1500]

import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!date) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay ?? 1500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();
const hhmm = (t) => `${t.slice(0, 2)}:${t.slice(2, 4)}`;

// 서원레저(서원힐스·서원밸리): /pub-api/booking/times 가 비회원 예약 화면의 티타임 목록을 JSON으로 돌려줍니다.
const seowon = {
  id: 'seowon',
  async fetch(day) {
    const base = 'https://www.seowongolf.co.kr';
    const clubs = [
      { clubId: 65, uri: 'hills', name: '서원힐스', area: '경기북부 > 파주', courses: { A: '이스트', B: '웨스트', C: '사우스' } },
      { clubId: 61, uri: 'valley', name: '서원밸리', area: '경기북부 > 파주', courses: {} },
    ];
    const rows = [];
    for (const c of clubs) {
      await sleep(delay);
      const res = await fetch(`${base}/pub-api/booking/times?clubId=${c.clubId}&date=${day.replace(/-/g, '')}&course=`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) { console.log(`${c.name}: HTTP ${res.status}`); continue; }
      const list = await res.json();
      console.log(`${c.name}: 티타임 ${list.length}건`);
      for (const t of list) {
        rows.push({
          source: 'official',
          site: 'seowongolf.co.kr',
          courseId: `seowon-${c.clubId}`,
          courseName: c.name,
          area: c.area,
          playDate: day,
          teeTime: hhmm(t.time),
          courseLayout: c.courses[t.course] ?? t.course,
          holes: t.hole,
          players: t.personnel,
          selfRound: t.isSelfRound,
          chargeType: t.chargeType,
          priceKrw: t.chargeValue,
          listPriceKrw: t.defaultChargeValue,
          cartKrw: t.cartAmount,
          reserveUrl: `${base}/${c.uri}/reservation/main`,
          fetchedAt,
        });
      }
    }
    return rows;
  },
};

const adapters = [seowon].filter((a) => !args.only || a.id === args.only);
const all = [];
for (const a of adapters) {
  try { all.push(...(await a.fetch(date))); }
  catch (e) { console.log(`${a.id}: 실패 ${e.message}`); }
}
await mkdir('data', { recursive: true });
const file = `data/official-${date}.json`;
await writeFile(file, JSON.stringify(all, null, 2));
console.log(`공식 홈페이지 ${adapters.length}개 어댑터, 티타임 ${all.length}건 저장: ${file}`);
