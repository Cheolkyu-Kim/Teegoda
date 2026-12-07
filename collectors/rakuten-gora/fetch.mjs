// 라쿠텐 GORA API로 골프장/플랜 가격을 가져와 티고다 공통 형식으로 저장합니다.
// 사용법:
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... [RAKUTEN_AFFILIATE_ID=...] [RAKUTEN_REFERER=...] \
//   node collectors/rakuten-gora/fetch.mjs --date 2026-12-05 [--area 8 | --area all] [--pages all]
//   --area all: 일본 47개 도도부현을 하나씩 조회 (한 번에 전국 조회하면 라쿠텐 서버가 시간 초과)
// 키는 코드나 채팅에 넣지 말고 환경변수(또는 GitHub Secrets)로만 전달하세요.

import { writeFile, mkdir } from 'node:fs/promises';

const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const VERSION = '20170623';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const appId = process.env.RAKUTEN_APP_ID || process.env.RAKUTEN_APPLICATION_ID;
const accessKey = process.env.RAKUTEN_ACCESS_KEY;
const affiliateId = process.env.RAKUTEN_AFFILIATE_ID;
// 앱에 허용 웹사이트를 등록한 경우 그 주소를 Referer로 보냄. 'github.com'처럼 https:// 없이 넣어도 됨
const rawReferer = (process.env.RAKUTEN_REFERER || '').trim();
const referer = rawReferer ? (/^https?:\/\//i.test(rawReferer) ? rawReferer : `https://${rawReferer}`) : '';
if (!appId) {
  console.error('RAKUTEN_APP_ID(또는 RAKUTEN_APPLICATION_ID) 환경변수가 필요합니다.');
  process.exit(1);
}
if (!accessKey) console.warn('경고: RAKUTEN_ACCESS_KEY가 없습니다. 현재 라쿠텐 API는 액세스 키가 필수라 거절될 수 있습니다.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(api, params) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...params });
  if (affiliateId) q.set('affiliateId', affiliateId);
  const headers = {};
  if (referer) {
    headers.Referer = referer.endsWith('/') ? referer : `${referer}/`;
    try { headers.Origin = new URL(referer).origin; } catch { /* Origin 없이 Referer만 보냄 */ }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${BASE}/${api}/${VERSION}?${q}`, { headers });
    if (res.status === 429 || res.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
    if (res.status === 404) return { Items: [], pageCount: 0 }; // 해당 조건에 결과 없음
    if (!res.ok) throw new Error(`${api} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res.json();
  }
  throw new Error(`${api}: 요청 한도 초과 또는 서버 오류가 계속됩니다.`);
}

const PREF = ['', '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'];

// 응답 필드 이름이 버전마다 조금씩 달라서 후보를 차례로 확인
const pick = (o, ...keys) => { for (const k of keys) if (o?.[k] != null && o[k] !== '') return o[k]; return null; };

function toRow(course, plan, playDate, areaCode) {
  return {
    source: 'rakuten-gora',
    courseId: String(pick(course, 'golfCourseId') ?? ''),
    courseName: pick(course, 'golfCourseName') ?? '',
    area: pick(course, 'prefecture') ?? PREF[areaCode] ?? '',
    lat: Number(pick(course, 'latitude')) || null,
    lng: Number(pick(course, 'longitude')) || null,
    rating: Number(pick(course, 'evaluation')) || null,
    playDate,
    teeTime: pick(plan, 'startTime', 'startTimeZone') ?? null, // 라쿠텐은 시각이 아니라 시간대 구분만 줌 (비어 있는 경우 많음)
    planName: pick(plan, 'planName') ?? null,
    priceJpy: Number(pick(plan, 'price', 'totalPrice', 'basePrice')) || null, // 세금 포함 1인 요금
    players: [plan?.playerNumMin ?? null, plan?.playerNumMax ?? null],
    caddie: plan?.caddie ? 'caddie' : 'none',
    lunch: Boolean(plan?.lunch),
    round: plan?.round ?? null,
    imageUrl: pick(course, 'golfCourseImageUrl'),
    ratingCount: Number(pick(course, 'ratingNum')) || null,
    reserveUrl: pick(course, 'reserveCalUrlPC', 'reserveCalUrl') ?? null, // 어필리에이트 ID 포함 예약 캘린더 링크
    // 플랜 상세(라쿠텐 문서 기준 코드값): 화면의 조건 표시·인원 필터에 씁니다.
    planId: plan?.planId ?? null,
    planType: plan?.planType ?? null, // 1 통상, 2 お得, 3 GORA 한정
    limitedTime: plan?.limitedTimeFlag === 1,
    caddieCode: plan?.caddie ?? null, // 0 셀프, 1 캐디
    cart: plan?.cart ?? null, // 1 2인승, 2 4·5인승, 3 전동, 4 수동
    assu2sum: plan?.assu2sum === 1,
    addFee2b: plan?.addFee2bFlag ? plan.addFee2b ?? null : null,
    addFee3b: plan?.addFee3bFlag ? plan.addFee3b ?? null : null,
    // 2B·3B組合せフラグ: 1이면 2명·3명 예약 때 다른 팀과 같은 조로 묶일 수 있음(조인). 0이면 묶지 않음.
    assort2b: plan?.assortment2bFlag === 1,
    assort3b: plan?.assortment3bFlag === 1,
    discount4sum: plan?.discount4sumFlag === 1,
    drink: Boolean(plan?.drink),
    stay: Boolean(plan?.stay),
    compe: Boolean(plan?.openCompe || plan?.regularCompe),
    stockStatus: plan?.callInfo?.stockStatus ?? null, // 1~4 예약 가능, 5 리퀘스트만, 6 취소 대기
    stockCount: plan?.callInfo?.stockCount ?? null,
    planUrl: plan?.callInfo?.reservePageUrlPC ?? null,
    rsvType: pick(course, 'golfCourseRsvType'), // 1 실시간 예약
    ic: pick(course, 'ic'),
    icDistance: pick(course, 'icDistance'),
    cancelFeeFlag: pick(course, 'cancelFeeFlag'),
    cancelFee: pick(course, 'cancelFee'),
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchArea(areaCode, playDate, maxPages, rows, state) {
  for (let page = 1; page <= maxPages; page++) {
    const data = await call('GoraPlanSearch', { playDate, areaCode: String(areaCode), page: String(page) });
    const items = data.Items ?? data.items ?? [];
    for (const it of items) {
      const course = it.Item ?? it;
      if (!state.sample) { state.sample = course; }
      const plans = course.planInfo ?? course.plans ?? [course];
      for (const p of plans) rows.push(toRow(course, p.plan ?? p, playDate, areaCode));
    }
    const pageCount = data.pageCount ?? 1;
    if (page >= pageCount) return pageCount;
    await sleep(1100); // 짧은 시간 대량 요청 시 차단될 수 있어 간격을 둠
  }
  return maxPages;
}

async function main() {
  const playDate = args.date;
  if (!playDate) throw new Error('--date YYYY-MM-DD 가 필요합니다.');
  const maxPages = args.pages === 'all' || !args.pages ? 100 : Number(args.pages);
  const areas = args.area === 'all' ? Array.from({ length: 47 }, (_, i) => i + 1) : args.area ? [Number(args.area)] : [];
  if (!areas.length) throw new Error('--area 번호 또는 --area all 이 필요합니다 (전국 한 번에 조회는 서버가 시간 초과).');
  const rows = [];
  const state = { sample: null };
  const summary = [];
  for (const a of areas) {
    const before = rows.length;
    try {
      await fetchArea(a, playDate, maxPages, rows, state);
    } catch (e) {
      console.warn(`${PREF[a]} 실패: ${e.message}`);
    }
    const n = rows.length - before;
    summary.push({ area: PREF[a], plans: n });
    console.log(`${PREF[a]}: 플랜 ${n}건`);
    await sleep(1100);
  }
  await mkdir('data', { recursive: true });
  const tag = args.area === 'all' ? 'japan' : `area${args.area}`;
  const out = `data/rakuten-gora-${playDate}-${tag}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  if (state.sample) {
    await writeFile('data/raw-sample.json', JSON.stringify(state.sample, null, 2));
    console.log('응답 필드(골프장):', Object.keys(state.sample).join(', '));
    const p0 = (state.sample.planInfo ?? [])[0];
    if (p0) console.log('응답 필드(플랜):', Object.keys(p0.plan ?? p0).join(', '));
    if (p0) console.log('플랜 예시:', JSON.stringify(p0.plan ?? p0).slice(0, 3000));
    console.log('골프장 예시:', JSON.stringify({ ...state.sample, planInfo: undefined }).slice(0, 2000));
  }
  const courses = new Set(rows.map((r) => r.courseId)).size;
  console.log(`합계: 골프장 ${courses}곳, 플랜 ${rows.length}건 저장: ${out}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
