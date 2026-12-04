// 티스캐너 공개 페이지가 쓰는 JSON API에서 골프장·티타임 가격을 수집합니다.
// 주의: 티스캐너 이용약관은 무단 복제와 자동화 도구 사용을 금지합니다. 리스크를 감수하기로 한 결정(2026-11-26)에 따라 작성했으며,
//       로그인·차단 우회 없이 공개 데이터만, 느린 속도(기본 1.5초 간격)로 요청합니다.
// 준비: npm i playwright && npx playwright install chromium
// 사용법: node collectors/teescanner/fetch.mjs --date 2026-12-05 [--area 3] [--max-courses 30] [--delay 1500]
//   --area: 상위 지역 번호 (3 경기남부, 4 경기북부, 5 충청북부 ...). 생략하면 전체 지역.

import { writeFile, mkdir } from 'node:fs/promises';

const API = 'https://foapi.teescanner.com/v1/';
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!date) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay ?? 1500);
const maxCourses = Number(args['max-courses'] ?? Infinity);
const until = Date.now() + Number(args['max-ms'] ?? Infinity); // 실시간 조회용 시간 제한: 넘으면 받은 것까지만 저장
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEADERS = { Accept: 'application/json', Origin: 'https://www.teescanner.com', Referer: 'https://www.teescanner.com/' };
const decode = (s = '') => s.replace(/&#40;/g, '(').replace(/&#41;/g, ')').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

async function req(path, { method = 'GET', form } = {}) {
  await sleep(delay);
  const opts = { method, headers: HEADERS };
  if (form) { const fd = new FormData(); for (const [k, v] of Object.entries(form)) fd.append(k, String(v)); opts.body = fd; }
  const res = await fetch(API + path, opts);
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
  const json = await res.json();
  if (json.result !== 0) throw new Error(`${path} result=${json.result} ${json.message ?? ''}`);
  return json.data;
}

async function areaGroups() {
  const all = await req('area/getAllAreaList');
  const tops = all.filter((a) => a.step === 2);
  return tops
    .filter((t) => !args.area || String(t.area_seq) === String(args.area) || t.area_name === args.area)
    .map((t) => ({ seq: t.area_seq, name: t.area_name, children: all.filter((c) => c.parent_area_seq === t.area_seq).map((c) => c.area_seq) }))
    .filter((g) => g.children.length);
}

// 지역별 골프장 목록: 실제 브라우저(Playwright)로 공개 목록 페이지를 열고,
// 그 페이지가 화면을 그리려고 받아온 목록 데이터를 그대로 읽음 (요청 위조 없음)
let browser;
async function coursesIn(group) {
  if (!browser) {
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
  }
  const page = await browser.newPage({ locale: 'ko-KR' });
  const seen = new Map();
  let total = Infinity;
  page.on('response', async (res) => {
    if (!res.url().includes('booking/getGolfclubListByGolfclub')) return;
    try {
      const j = await res.json();
      if (j.result !== 0) return;
      total = j.data?.totalCnt ?? total;
      for (const c of j.data?.golfclubList ?? []) seen.set(c.golfclub_seq, c);
    } catch { /* 무시 */ }
  });
  const url = `https://www.teescanner.com/booking/list?${new URLSearchParams({ tab: 'golfcourse', roundDay: date, areaList: group.children.join(','), orderType: 'recommend' })}`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  // 목록이 스크롤할 때마다 20곳씩 더 불러오므로 끝까지 천천히 스크롤
  for (let i = 0; i < 40 && seen.size < total && Date.now() < until; i++) {
    const before = seen.size;
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(delay);
    if (seen.size === before) { await page.waitForTimeout(delay); if (seen.size === before) break; }
  }
  await page.close();
  return [...seen.values()];
}

async function main() {
  const rows = [];
  const groups = await areaGroups();
  let courseCount = 0;
  for (const g of groups) {
    const courses = await coursesIn(g);
    console.log(`${g.name}: 골프장 ${courses.length}곳`);
    for (const c of courses) {
      if (courseCount >= maxCourses || Date.now() > until) break;
      courseCount++;
      let tees = [];
      try {
        const d = await req(`booking/getTeeTimeListbyGolfclub?${new URLSearchParams({ golfclub_seq: c.golfclub_seq, roundDay: date, orderType: '' })}`);
        tees = d.teeTimeList ?? [];
      } catch (e) { console.warn(`  ${decode(c.golfclub_name)} 티타임 실패: ${e.message}`); }
      for (const t of tees) {
        rows.push({
          source: 'teescanner',
          courseId: String(c.golfclub_seq),
          courseName: decode(c.golfclub_name),
          area: decode(c.area_name),
          lat: Number(c.latitude) || null,
          lng: Number(c.longitude) || null,
          rating: c.avg_grade ?? null,
          membership: c.membership_type ?? null,
          playDate: date,
          teeTime: t.teetime_time,
          courseLayout: decode(t.course_name),
          caddie: t.caddie_type === 'NO' ? 'none' : 'caddie',
          // 받아주는 인원(alliance_Np가 비어 있지 않으면 N인 예약 가능, ALL/FIELD는 결제 방식 구분)
          players: [2, 3, 4, 5].filter((n) => t[`alliance_${n}p`]),
          priceKrw: t.min_cost ?? null,
          listPriceKrw: t.min_orgin_cost ?? null,
          reserveUrl: `https://www.teescanner.com/booking/detail?tab=teetime&golfclub_seq=${c.golfclub_seq}&roundDay=${date}`,
          fetchedAt: new Date().toISOString(),
        });
      }
    }
    if (courseCount >= maxCourses || Date.now() > until) break;
  }
  if (browser) await browser.close();
  await mkdir('data', { recursive: true });
  const out = `data/teescanner-${date}${args.area ? `-area${args.area}` : ''}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  console.log(`골프장 ${courseCount}곳, 티타임 ${rows.length}건 저장: ${out}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
