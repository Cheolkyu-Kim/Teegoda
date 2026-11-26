// 티스캐너 공개 페이지가 쓰는 JSON API에서 골프장·티타임 가격을 수집합니다.
// 주의: 티스캐너 이용약관은 무단 복제와 자동화 도구 사용을 금지합니다. 리스크를 감수하기로 한 결정(2026-11-26)에 따라 작성했으며,
//       로그인·차단 우회 없이 공개 데이터만, 느린 속도(기본 1.5초 간격)로 요청합니다.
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
    .filter((t) => !args.area || String(t.area_seq) === String(args.area))
    .map((t) => ({ seq: t.area_seq, name: t.area_name, children: all.filter((c) => c.parent_area_seq === t.area_seq).map((c) => c.area_seq) }))
    .filter((g) => g.children.length);
}

async function coursesIn(group) {
  const list = [];
  for (let page = 1; page < 50; page++) {
    const q = { page, page_size: 20, orderType: 'recommend', roundDay: date, tab: 'golfcourse', areaList: group.children.join(','), b2b_seq: 0 };
    const data = await req(`booking/getGolfclubListByGolfclub?${new URLSearchParams(q)}`, { method: 'POST', form: q });
    list.push(...(data.golfclubList ?? []));
    if (!data.golfclubList?.length || list.length >= (data.totalCnt ?? 0)) break;
  }
  return list;
}

async function main() {
  const rows = [];
  const groups = await areaGroups();
  let courseCount = 0;
  for (const g of groups) {
    const courses = await coursesIn(g);
    console.log(`${g.name}: 골프장 ${courses.length}곳`);
    for (const c of courses) {
      if (courseCount >= maxCourses) break;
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
          priceKrw: t.min_cost ?? null,
          listPriceKrw: t.min_orgin_cost ?? null,
          reserveUrl: `https://www.teescanner.com/booking/detail?tab=teetime&golfclub_seq=${c.golfclub_seq}&roundDay=${date}`,
          fetchedAt: new Date().toISOString(),
        });
      }
    }
    if (courseCount >= maxCourses) break;
  }
  await mkdir('data', { recursive: true });
  const out = `data/teescanner-${date}${args.area ? `-area${args.area}` : ''}.json`;
  await writeFile(out, JSON.stringify(rows, null, 2));
  console.log(`골프장 ${courseCount}곳, 티타임 ${rows.length}건 저장: ${out}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
