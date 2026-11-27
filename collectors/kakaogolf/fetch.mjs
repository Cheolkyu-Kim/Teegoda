// 카카오골프예약(www.kakao.golf) 웹에서 날짜별 티타임과 그린피를 모읍니다.
// 로그인 없이 웹에 공개된 정보만 읽습니다. robots.txt(Crawl-delay 1초, /my /payment /reservation /join/ /cc/ 금지)를
// 지키며, 금지 경로는 호출하지 않고 요청 사이에 4초 쉽니다. 차단(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/kakaogolf/fetch.mjs --date 2026-12-05 [--areas 1,2] [--max-courses 50] [--delay 1500]
//   --areas: 지역 코드 1 서울/경기, 12 강원, 22 충청, 31 경상, 41 전라, 46 제주 (생략하면 /api/location/area 에서 받아 전체)
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('--date YYYY-MM-DD 가 필요합니다');
const ymd = date.replaceAll('-', '');
const BASE = 'https://www.kakao.golf';
// 카카오 쪽 보안이 약 5분에 100회 정도에서 403을 주므로, 그 아래(5분에 약 75회)로 천천히 읽습니다.
const delay = Math.max(1000, Number(args.delay ?? 4000));
const maxCourses = Number(args['max-courses'] ?? Infinity);
const AREA_FALLBACK = [1, 12, 22, 31, 41, 46];
const SIGUNGU = '459'; // 거리 계산 기준(서울). 가격에는 영향 없음
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();

class Blocked extends Error {}
async function post(path, body) {
  await sleep(delay);
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Origin: BASE,
      Referer: `${BASE}/tee-time`,
      'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf green-fee comparison)',
    },
    body: JSON.stringify(body),
  });
  if (res.status === 403 || res.status === 429) throw new Blocked(`${path} HTTP ${res.status}`);
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
  return res.json();
}

const FILTER = {
  greenFee: 0, greenFeeList: [], timeZone: 0, timeZoneList: [0], orderForGolfClubListMode: 0, orderForTeeTimeListMode: 0,
  timeZoneDisable: 0, greenFeeDisable: 0, paymentMethodDisable: 0, visitorCntDisable: 0, eventEnable: false,
  paymentMethodFlag: 0, paymentMethodList: [], visitorCntFlag: 0, visitorCnts: [], holeCnt: 0, holeCntFlag: 0, holeCntList: [],
  event: 0, events: [], isOnlyAvailableTeeTime: false, isOnlyCashBackTeeTime: false, isOnlyLowGuarantee: false, paymentMethod: '', visitorCnt: 0,
};
const searchBody = (area) => ({
  date: ymd, qfSeq: '0', searchType: 2, lowGuarantee: 'N', selectedDates: null, flagCashBack: 'N', quickFilterTypeHistory: null,
  weekType: '1', areas1s: [area], enterType: 'MAIN_AREA', searchSeq: String(area), reservFlag: 'N', title: '', listType: '0',
  detailAreaText: '', filter: FILTER, isOnlyCashBackCondition: 'false', golfinfos: [], searchName: '', areas2: [0], sigunguSeq: SIGUNGU,
});
const hhmm = (t = '') => (/^\d{4}$/.test(t) ? `${t.slice(0, 2)}:${t.slice(2)}` : t);

const rows = [];
let stopped = null;
try {
  const info = await post('/api/golf/info/list', { appVersion: '1' });
  const golf = new Map((info.list ?? []).map((g) => [g.golfInfoSeq, g]));
  console.log(`골프장 정보 ${golf.size}곳`);

  let areas = args.areas ? args.areas.split(',').map(Number) : null;
  if (!areas) {
    try {
      const loc = await post('/api/location/area', {});
      areas = (loc.list ?? []).filter((x) => x.code === 1).map((x) => x.seq);
    } catch (e) {
      if (e instanceof Blocked) throw e;
    }
    if (!areas?.length) areas = AREA_FALLBACK;
  }
  const targets = new Map();
  for (const a of areas) {
    const s = await post('/api/tee-time/search', searchBody(a));
    const list = (s.list ?? []).filter((c) => Number(c.timeCnt) > 0);
    for (const c of list) targets.set(c.golfInfoSeq, c);
    console.log(`지역 ${a}: 예약 가능 골프장 ${list.length}곳`);
  }

  let n = 0;
  for (const [seq, summary] of targets) {
    if (n++ >= maxCourses) break;
    const g = golf.get(seq) ?? {};
    let d;
    try {
      d = await post('/api/tee-time/detail', {
        golfSeq: seq, date: ymd, sigunguSeq: SIGUNGU, weekType: 0,
        filter: { greenFee: 0, timeZone: 0, visitorCnt: 0, visitorCnts: [], event: 0, events: [], paymentMethod: '', holeCnt: 0 },
      });
    } catch (e) {
      if (e instanceof Blocked) throw e;
      console.log(`${seq}: ${e.message}`);
      continue;
    }
    const tees = (d.list ?? []).filter((t) => t.bookDate === ymd);
    for (const t of tees) {
      const price = Number(t.greenFeeDC ?? t.greenFeeDP);
      if (!(price > 0)) continue;
      rows.push({
        source: 'kakaogolf',
        courseId: String(seq),
        courseName: g.golfInfoName ?? g.nameInformal ?? `카카오골프 ${seq}`,
        region: g.addressShort ?? '',
        address: g.address ?? '',
        rating: summary.avgStarScore ?? null,
        lat: g.latitude ? Number(g.latitude) : null,
        lng: g.longitude ? Number(g.longitude) : null,
        playDate: date,
        teeTime: hhmm(t.bookTime),
        courseLayout: t.CourseName ?? '',
        holes: t.holeCnt ?? null,
        priceKrw: price,
        listPriceKrw: Number(t.greenFeeNO) > price ? Number(t.greenFeeNO) : null,
        payment: t.paymentMethod === 'OS' ? '현장결제' : t.paymentMethod ? '선결제' : null,
        condition: t.bookName || null,
        players: t.visitorCnt ?? null,
        reserveUrl: `${BASE}/golf/${seq}`,
        fetchedAt,
      });
    }
    console.log(`${g.golfInfoName ?? seq}: 티타임 ${tees.length}개`);
  }
} catch (e) {
  if (!(e instanceof Blocked)) throw e;
  stopped = e.message;
  console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`);
}

await mkdir('data', { recursive: true });
const out = `data/kakaogolf-${date}.json`;
await writeFile(out, JSON.stringify(rows, null, 1));
console.log(`카카오골프예약 티타임 ${rows.length}개 → ${out}${stopped ? ' (중간 차단)' : ''}`);
