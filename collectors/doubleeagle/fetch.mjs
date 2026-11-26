// 더블이글(dbegl.com) 골프장 페이지에서 골프장 기본 정보와 공식 홈페이지 주소, 대표 그린피를 모읍니다.
// robots.txt 준수: 일반 봇에게 허용된 골프장 상세 페이지(쿼리 없는 주소)만 읽고, 금지된 date= / page= 같은
// 변형 주소(캘린더 티타임 목록 등)는 읽지 않습니다. Crawl-delay 2초보다 느린 3초 간격, 한국 시간 오전 9시 전후는 피해서 실행하세요.
// 사용법: node collectors/doubleeagle/fetch.mjs [--max 400] [--delay 3000]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const BASE = 'https://dbegl.com';
const delay = Math.max(2000, Number(args.delay ?? 3000));
const max = Number(args.max ?? Infinity);
const UA = 'TigodaBot/0.1 (golf course directory research)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();

async function get(path) {
  const res = await fetch(BASE + path, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xml' } });
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
  return res.text();
}

const sitemap = await get('/sitemap.xml');
const ids = new Map();
for (const m of sitemap.matchAll(/<loc>https:\/\/dbegl\.com(\/golf-courses\/(\d+)-[^<\/?]+)<\/loc>/g)) {
  if (!ids.has(m[2])) ids.set(m[2], m[1]);
}
console.log(`사이트맵 골프장 ${ids.size}곳`);

const courses = [];
const teeTimes = [];
let n = 0;
for (const [id, path] of ids) {
  if (n++ >= max) break;
  await sleep(delay);
  try {
    const html = await get(path);
    const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    const gc = json && JSON.parse(json[1]).props?.pageProps?.gc;
    if (!gc) { console.log(`${id}: 데이터 없음`); continue; }
    courses.push({
      source: 'doubleeagle',
      courseId: String(gc.id),
      courseName: gc.name,
      region: gc.regionName,
      address: gc.roadAddress || gc.jibunAddress,
      phone: gc.phone,
      website: gc.website,
      mobileWebsite: gc.mobileWebsite,
      membership: gc.isMembership,
      greenFeeKrw: gc.greenFee,
      priceNote: (gc.texts || []).map((t) => t.text).filter(Boolean).join(' / ') || null,
      naverRating: gc.naverRating ? Number(gc.naverRating) : null,
      naverReviewCount: gc.naverReviewCount ?? null,
      naverPlaceUrl: gc.naverPlaceUrl,
      kakaoPlaceUrl: gc.kakaoPlaceUrl,
      tags: (gc.tags || []).map((t) => t.name ?? t).filter((t) => typeof t === 'string'),
      pageUrl: BASE + decodeURI(path),
      fetchedAt,
    });
    for (const t of gc.cancelTeeTimes?.data ?? []) {
      const via = (t.listText || []).find((x) => x.widgetType === 'pill')?.content ?? null;
      teeTimes.push({
        source: 'doubleeagle', via, courseId: String(gc.id), courseName: gc.name,
        playDate: t.startDate, startAt: t.startAt, courseLayout: t.course || null,
        priceKrw: t.greenFee, label: t.label?.text ?? null, fetchedAt,
      });
    }
    if (n % 25 === 0) console.log(`${n}곳 처리`);
  } catch (e) {
    console.log(`${id}: ${e.message}`);
    if (/HTTP (403|429)/.test(e.message)) { console.log('접근이 막혀 중단합니다.'); break; }
  }
}

await mkdir('data', { recursive: true });
const day = fetchedAt.slice(0, 10);
await writeFile(`data/doubleeagle-courses-${day}.json`, JSON.stringify(courses, null, 2));
await writeFile(`data/doubleeagle-teetimes-${day}.json`, JSON.stringify(teeTimes, null, 2));
const withSite = courses.filter((c) => c.website).length;
console.log(`완료: 골프장 ${courses.length}곳 (공식 홈페이지 주소 ${withSite}곳), 최근 취소티 샘플 ${teeTimes.length}건`);
