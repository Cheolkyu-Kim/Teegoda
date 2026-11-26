// 라쿠텐 GORA API로 골프장/플랜 가격을 가져와 티고다 공통 형식으로 저장합니다.
// 사용법:
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... [RAKUTEN_AFFILIATE_ID=...] \
//   node collectors/rakuten-gora/fetch.mjs --date 2026-12-05 --area 13 --pages 1
// 키는 코드나 채팅에 넣지 말고 환경변수(또는 GitHub Secrets)로만 전달하세요.
// 파라미터 이름은 공식 문서(https://webservice.rakuten.co.jp/documentation)에서 다시 확인이 필요합니다.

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
  for (let attempt = 0; attempt < 3; attempt++) {
    const headers = {};
    if (referer) {
      headers.Referer = referer.endsWith('/') ? referer : `${referer}/`;
      try { headers.Origin = new URL(referer).origin; } catch { /* Origin 없이 Referer만 보냄 */ }
    }
    const res = await fetch(`${BASE}/${api}/${VERSION}?${q}`, { headers });
    if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${api} ${res.status}: ${await res.text()}`);
    return res.json();
  }
  throw new Error(`${api}: 요청 한도 초과(429)가 계속됩니다.`);
}

// 공통 가격 레코드: 골프장 × 날짜 × (티타임/플랜) × 예약처 × 가격 × 수집시각
function toRow(item, playDate) {
  return {
    source: 'rakuten-gora',
    courseId: String(item.golfCourseId ?? ''),
    courseName: item.golfCourseName ?? '',
    area: item.prefecture ?? item.areaCode ?? '',
    playDate,
    teeTime: item.startTime ?? null,
    planName: item.planName ?? null,
    priceJpy: Number(item.price ?? item.basePrice ?? 0) || null,
    reserveUrl: item.reserveCalUrl ?? item.planUrl ?? null,
    fetchedAt: new Date().toISOString(),
  };
}

async function main() {
  const playDate = args.date;
  const pages = Number(args.pages ?? 1);
  if (!playDate) throw new Error('--date YYYY-MM-DD 가 필요합니다.');
  const rows = [];
  for (let page = 1; page <= pages; page++) {
    const params = { playDate, page: String(page) };
    if (args.area) params.areaCode = args.area;
    const data = await call('GoraPlanSearch', params);
    const items = data.Items ?? data.items ?? [];
    for (const it of items) {
      const course = it.Item ?? it;
      const plans = course.planInfo ?? course.plans ?? [course];
      for (const p of plans) rows.push(toRow({ ...course, ...(p.plan ?? p) }, playDate));
    }
    if (page >= (data.pageCount ?? 1)) break;
    await sleep(1100); // 짧은 시간 대량 요청 시 차단될 수 있어 간격을 둡니다.
  }
  await mkdir('data', { recursive: true });
  const out = `data/rakuten-gora-${playDate}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  console.log(`${rows.length}건 저장: ${out}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
