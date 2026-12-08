// 라쿠텐 GORA API로 골프장/플랜 가격을 가져와 티고다 공통 형식으로 저장합니다.
// 사용법:
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... [RAKUTEN_AFFILIATE_ID=...] [RAKUTEN_REFERER=...] \
//   node collectors/rakuten-gora/fetch.mjs --date 2026-12-05 [--area 8 | --area all] [--pages all]
//   node collectors/rakuten-gora/fetch.mjs --dates "2026-12-05 2026-12-06 ..." --area all  (여러 날짜를 한 번에: 날짜마다 파일 1개)
//   [--interval 1100] 요청 사이 최소 간격(ms, 1000 미만 불가) [--concurrency 8] 응답 기다리는 요청 최대 수 [--date-window 2] 동시에 받는 날짜 수
//   --area all: 일본 47개 도도부현을 하나씩 조회 (한 번에 전국 조회하면 라쿠텐 서버가 시간 초과)
// 키는 코드나 채팅에 넣지 말고 환경변수(또는 GitHub Secrets)로만 전달하세요.

import { writeFile, mkdir } from 'node:fs/promises';
import { makeLimiter, callGora } from './limiter.mjs';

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

// 요청 간격은 limiter 가 지킵니다(보내는 시각 1.1초 이상 간격, 응답 대기 중에는 다음 요청을 미리 보냄).
const lim = makeLimiter({ interval: Number(args.interval ?? 1100), concurrency: Number(args.concurrency ?? 8) });
const call = (api, params) => callGora(lim, { base: BASE, version: VERSION, api, params, appId, accessKey, affiliateId, referer });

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

// 한 지역의 모든 페이지: 1쪽에서 전체 쪽수를 알면 나머지 쪽을 한꺼번에 대기열에 넣습니다.
async function fetchArea(areaCode, playDate, maxPages, state) {
  const pages = [];
  const take = (page, data) => {
    const rows = [];
    for (const it of data.Items ?? data.items ?? []) {
      const course = it.Item ?? it;
      if (!state.sample) state.sample = course;
      const plans = course.planInfo ?? course.plans ?? [course];
      for (const p of plans) rows.push(toRow(course, p.plan ?? p, playDate, areaCode));
    }
    pages[page] = rows;
  };
  const first = await call('GoraPlanSearch', { playDate, areaCode: String(areaCode), page: '1' });
  take(1, first);
  const last = Math.min(first.pageCount ?? 1, maxPages);
  let failed = 0;
  await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => i + 2).map((page) =>
    call('GoraPlanSearch', { playDate, areaCode: String(areaCode), page: String(page) })
      .then((d) => take(page, d))
      .catch((e) => { failed++; console.warn(`${playDate} ${PREF[areaCode]} ${page}쪽 실패: ${e.message}`); })));
  return { rows: pages.flat().filter(Boolean), failed };
}

async function fetchDate(playDate, areas, maxPages, state, tag) {
  const t0 = Date.now();
  const byArea = await Promise.all(areas.map(async (a) => {
    try {
      const r = await fetchArea(a, playDate, maxPages, state);
      console.log(`${playDate} ${PREF[a]}: 플랜 ${r.rows.length}건${r.failed ? ` (실패한 쪽 ${r.failed})` : ''}`);
      return r.rows;
    } catch (e) {
      console.warn(`${playDate} ${PREF[a]} 실패: ${e.message}`);
      return [];
    }
  }));
  const rows = byArea.flat(); // 지역 순서 그대로
  const out = `data/rakuten-gora-${playDate}-${tag}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  const courses = new Set(rows.map((r) => r.courseId)).size;
  console.log(`${playDate} 합계: 골프장 ${courses}곳, 플랜 ${rows.length}건 저장: ${out} (${Math.round((Date.now() - t0) / 1000)}초, 누적 요청 ${lim.sent}회)`);
}

async function main() {
  const dates = String(args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error('--date YYYY-MM-DD 또는 --dates "YYYY-MM-DD ..." 가 필요합니다.');
  const maxPages = args.pages === 'all' || !args.pages ? 100 : Number(args.pages);
  const areas = args.area === 'all' ? Array.from({ length: 47 }, (_, i) => i + 1) : args.area ? [Number(args.area)] : [];
  if (!areas.length) throw new Error('--area 번호 또는 --area all 이 필요합니다 (전국 한 번에 조회는 서버가 시간 초과).');
  const tag = args.area === 'all' ? 'japan' : `area${args.area}`;
  const state = { sample: null };
  await mkdir('data', { recursive: true });
  const t0 = Date.now();
  // 날짜 몇 개를 겹쳐서 받아, 한 날짜 끝부분(느린 지역 몇 개만 남은 때)에도 요청 간격을 놀리지 않습니다.
  const queue = [...dates];
  const win = Math.max(1, Number(args['date-window'] ?? 2));
  await Promise.all(Array.from({ length: Math.min(win, queue.length) }, async () => {
    while (queue.length) await fetchDate(queue.shift(), areas, maxPages, state, tag);
  }));
  if (state.sample) {
    await writeFile('data/raw-sample.json', JSON.stringify(state.sample, null, 2));
    console.log('응답 필드(골프장):', Object.keys(state.sample).join(', '));
    const p0 = (state.sample.planInfo ?? [])[0];
    if (p0) console.log('응답 필드(플랜):', Object.keys(p0.plan ?? p0).join(', '));
  }
  const sec = (Date.now() - t0) / 1000;
  console.log(`전체: 날짜 ${dates.length}개, 요청 ${lim.sent}회, ${Math.round(sec / 60)}분 (평균 요청 간격 ${(sec / Math.max(1, lim.sent)).toFixed(2)}초, 최소 간격 ${lim.gap}ms)`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
