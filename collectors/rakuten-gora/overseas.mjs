// 라쿠텐 GORA 해외 예약(해외 전체)의 날짜별 플랜 가격을 가져옵니다. 공식 API만 씁니다.
// 사용법: RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... node collectors/rakuten-gora/overseas.mjs --dates "2026-12-05 2026-12-06" [--delay 1200]
// - 해외 골프장 목록(areaCode 48)을 한 번 받고, 모든 해외 골프장마다 날짜별 플랜을 조회합니다.
//   (플랜 검색은 areaCode 48로는 결과가 없고, 골프장 번호로 조회해야 나옵니다.)
// - 첫 날짜에 플랜이 하나도 없는 골프장은 판매하지 않는 곳으로 보고 다음 날짜부터 건너뜁니다.
// - 결과: data/rakuten-gora-overseas-<날짜>.json. 키는 코드·로그에 남기지 않습니다.
import { writeFile, mkdir } from 'node:fs/promises';

const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const VERSION = '20170623';
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const appId = process.env.RAKUTEN_APP_ID || process.env.RAKUTEN_APPLICATION_ID;
const accessKey = process.env.RAKUTEN_ACCESS_KEY;
const affiliateId = process.env.RAKUTEN_AFFILIATE_ID;
const rawReferer = (process.env.RAKUTEN_REFERER || '').trim();
const referer = rawReferer ? (/^https?:\/\//i.test(rawReferer) ? rawReferer : `https://${rawReferer}`) : '';
if (!appId) { console.error('RAKUTEN_APP_ID 환경변수가 필요합니다.'); process.exit(1); }
const dates = String(args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length) { console.error('--dates "YYYY-MM-DD ..." 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1200)); // 라쿠텐 API 한도(초당 1회) 아래로
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(api, params) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...params });
  if (affiliateId) q.set('affiliateId', affiliateId);
  const headers = {};
  if (referer) {
    headers.Referer = referer.endsWith('/') ? referer : `${referer}/`;
    try { headers.Origin = new URL(referer).origin; } catch { /* Referer만 */ }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(delay);
    const res = await fetch(`${BASE}/${api}/${VERSION}?${q}`, { headers });
    if (res.status === 429 || res.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
    if (res.status === 404) return { Items: [], pageCount: 0 };
    if (!res.ok) throw new Error(`${api} ${res.status}`);
    return res.json();
  }
  throw new Error(`${api}: 요청 한도 초과 또는 서버 오류가 계속됩니다.`);
}

// 이름 끝 괄호: （タイ・バンコク） → 나라·도시
const CITY = { バンコク: '방콕', パタヤ: '파타야', チェンマイ: '치앙마이', ホアヒン: '후아힌', プーケット: '푸켓·사무이', サムイ: '푸켓·사무이', カオヤイ: '카오야이', カンチャナブリ: '깐짜나부리',
  ホーチミン: '호치민·푸꾸옥', フーコック: '호치민·푸꾸옥', ハノイ: '하노이·하이퐁', ダナン: '다낭·호이안', ニャチャン: '나트랑·달랏', ダラット: '나트랑·달랏' };
// 이름 괄호 안의 나라 → 나라 코드. 모르는 나라도 빼지 않고 이름 그대로 넘깁니다(로그에 남김).
const LAND = { タイ: 'TH', ベトナム: 'VN', フィリピン: 'PH', マレーシア: 'MY', インドネシア: 'ID', バリ: 'ID', カンボジア: 'KH', ラオス: 'LA', ミャンマー: 'MM', シンガポール: 'SG',
  韓国: 'KR', 台湾: 'TW', 中国: 'CN', 香港: 'HK', マカオ: 'MO', グアム: 'GU', サイパン: 'MP', ハワイ: 'US', オアフ: 'US', マウイ: 'US', カウアイ: 'US', ハワイ島: 'US', ラナイ: 'US', アメリカ: 'US', オーストラリア: 'AU', ニュージーランド: 'NZ' };
const KO = { TH: '태국', VN: '베트남' };
function placeOf(name = '') {
  const tags = [...name.normalize('NFKC').matchAll(/\(([^()]*)\)/g)].map((m) => m[1]);
  const t = tags.find((x) => Object.keys(LAND).some((k) => x.includes(k))) ?? tags.at(-1);
  if (!t) return { country: null, city: null, cityJa: null };
  const [land, city = ''] = t.split(/[・･]/);
  const country = Object.entries(LAND).find(([k]) => land.includes(k))?.[1] ?? null;
  const ko = Object.entries(CITY).find(([k]) => city.includes(k))?.[1];
  return { country, city: ko && KO[country] ? `${KO[country]} > ${ko}` : null, cityJa: city || land };
}

// 해외 플랜 이름에 자주 나오는 말만 옮깁니다(못 옮긴 원문은 planJa 로 함께 보여 줍니다).
const TERMS = [
  [/冬トク/g, '겨울 특가'], [/夏トク/g, '여름 특가'], [/リアルタイム/g, '실시간'], [/送迎(無し|なし)/g, '픽업 없음'], [/事前決済/g, '사전 결제'], [/現地(払い|決済)/g, '현장 결제'],
  [/空港[~〜～]コース間の送迎付/g, '공항↔코스 픽업 포함'], [/バンコク市内ホテル送迎付/g, '방콕 시내 호텔 픽업 포함'], [/パタヤ市内ホテル送迎付/g, '파타야 시내 호텔 픽업 포함'],
  [/(市内)?ホテル送迎付/g, '호텔 픽업 포함'], [/送迎付/g, '픽업 포함'], [/土日祝/g, '주말·공휴일 '], [/土日/g, '주말 '], [/平日/g, '평일 '], [/\//g, ' / '], [/(\d+)名様以上/g, '$1명 이상'], [/(\d+)名様/g, '$1명'],
  [/キャディ(ー)?/g, '캐디'], [/カート/g, '카트'], [/早朝/g, '이른 아침'], [/午後/g, '오후'], [/薄暮/g, '해 질 녘'], [/昼食付|ランチ付/g, '점심 포함'], [/[＊*]/g, ' · '],
];
const planKo = (p = '') => TERMS.reduce((s, [re, to]) => s.replace(re, to), p.normalize('NFKC')).replace(/\s+/g, ' ').trim();
const pick = (o, ...keys) => { for (const k of keys) if (o?.[k] != null && o[k] !== '') return o[k]; return null; };

const list = [];
for (let page = 1; ; page++) {
  const d = await call('GoraGolfCourseSearch', { areaCode: '48', page: String(page) });
  list.push(...(d.Items ?? []).map((i) => i.Item ?? i));
  if (page >= (d.pageCount ?? 1) || !(d.Items ?? []).length) break;
}
const sea = list.map((c) => ({ c, place: placeOf(c.golfCourseName) }));
const byCc = sea.reduce((o, x) => ((o[x.place.country ?? '?'] = (o[x.place.country ?? '?'] || 0) + 1), o), {});
console.log(`해외 골프장 ${list.length}곳 모두 조회 (나라별 ${JSON.stringify(byCc)})`);
for (const x of sea.filter((x) => !x.place.country)) console.log(`나라를 못 읽은 골프장: ${x.c.golfCourseName}`);
const dead = new Set();
await mkdir('data', { recursive: true });
for (const [i, date] of dates.entries()) {
  const rows = [];
  let courses = 0;
  for (const { c, place } of sea) {
    if (i > 0 && dead.has(c.golfCourseId)) continue;
    let d;
    try { d = await call('GoraPlanSearch', { golfCourseId: String(c.golfCourseId), playDate: date }); } catch (e) { console.warn(`${c.golfCourseId}: ${e.message}`); continue; }
    const it = (d.Items ?? [])[0];
    const course = it?.Item ?? it;
    const plans = (course?.planInfo ?? []).map((p) => p.plan ?? p).filter((p) => Number(p.price) > 0);
    if (!plans.length) { if (i === 0) dead.add(c.golfCourseId); continue; }
    courses++;
    for (const p of plans) {
      rows.push({
        source: 'rakuten-gora-overseas', country: place.country, area: place.city, areaJa: place.cityJa,
        courseId: String(c.golfCourseId), courseName: c.golfCourseName.normalize('NFKC'),
        address: (c.address || '').replace(/^海外/, '').trim() || null,
        lat: Number(c.latitude) || null, lng: Number(c.longitude) || null,
        rating: Number(pick(course, 'evaluation', 'golfCourseRating')) || null, ratingCount: Number(pick(course, 'ratingNum')) || null,
        imageUrl: pick(course, 'golfCourseImageUrl') ?? pick(c, 'golfCourseImageUrl'),
        playDate: date, planId: p.planId ?? null, planName: planKo(p.planName), planJa: p.planName ? p.planName.normalize('NFKC') : null,
        priceJpy: Number(p.price), players: [p.playerNumMin ?? null, p.playerNumMax ?? null], round: p.round ?? null, caddie: p.caddie ?? null, cart: p.cart ?? null, // cart: 0 없음, 1 2인승, 2 4·5인승, 3 전동, 4 수동(플랜 요금에 포함)
        stockStatus: p.callInfo?.stockStatus ?? null, // 1~4 예약 가능, 5 리퀘스트만
        reserveUrl: p.callInfo?.reservePageUrlPC ?? pick(course, 'reserveCalUrlPC', 'reserveCalUrl') ?? null,
      });
    }
  }
  const out = `data/rakuten-gora-overseas-${date}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  console.log(`${date}: 골프장 ${courses}곳, 플랜 ${rows.length}건 → ${out}`);
}
