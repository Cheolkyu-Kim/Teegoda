// XGOLF 조인(1인 조인) 공개 목록과 골프장 목록을 수집합니다.
// 주의: XGOLF robots.txt와 약관은 자동 수집을 막고 있습니다. 리스크를 감수하기로 한 결정(2026-11-26)에 따라 작성했으며,
//       로그인 없이 누구나 보는 조인 목록 페이지만, 실제 브라우저로 느리게 읽습니다. 부킹(티타임) 화면은 로그인이 필요해 수집하지 않습니다.
// 준비: npm i playwright && npx playwright install chromium
// 사용법: node collectors/xgolf/fetch.mjs [--max-pages 20] [--delay 2000]

import { writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const maxPages = Number(args['max-pages'] ?? 20);
const delay = Number(args.delay ?? 2000);
const BASE = 'https://www.xgolf.com';
const LIST = `${BASE}/one_booking/one_booking_normal.asp`;
const fetchedAt = new Date().toISOString();

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'ko-KR' });
const resp = await page.goto(LIST, { waitUntil: 'domcontentloaded', timeout: 60000 });
console.log(`열린 페이지: HTTP ${resp?.status()} ${page.url()} / 제목: ${await page.title()}`);
if (!(await page.locator('select[name=sClubCode]').count())) console.log('조인 화면이 아닙니다. 본문 앞부분:', (await page.locator('body').innerText()).slice(0, 500));

// 조인 검색 폼의 골프장 선택 목록 = XGOLF가 다루는 국내 골프장 목록
const courses = await page.$$eval('select[name=sClubCode] option', (os) =>
  os.filter((o) => o.value).map((o) => ({ source: 'xgolf', clubCode: o.value, name: o.textContent.trim() }))
);

const parseRows = () =>
  page.$$eval('table thead th', (ths) => ths.length).then(() =>
    page.$$eval('table tbody tr[onclick*="room_idx"]', (trs) =>
      trs.map((tr) => {
        const td = [...tr.querySelectorAll('td')].map((c) => c.innerText.replace(/\s+\n/g, '\n').trim());
        const room = (tr.getAttribute('onclick').match(/room_idx=(\d+)/) || [])[1];
        return { room, td };
      })
    )
  );

const rows = [];
for (let p = 1; p <= maxPages; p++) {
  const got = await parseRows();
  for (const { room, td } of got) {
    const [day, place, courseTime, event, cond, , host] = td;
    const [areaPart, ...nameParts] = place.split('\n');
    const [courseLayout, teeTime] = courseTime.split('\n').map((s) => s.trim());
    const prices = [...event.matchAll(/([\d,]{5,})\s*원/g)].map((m) => Number(m[1].replace(/,/g, '')));
    rows.push({
      source: 'xgolf-join',
      roomId: room,
      playDate: (day.match(/(\d{4})\.(\d{2})\.(\d{2})/) || []).slice(1).join('-') || day,
      area: areaPart.replace(/[[\]]/g, '').trim(),
      courseName: nameParts.join(' ').trim(),
      courseLayout,
      teeTime,
      event,
      pricePerPersonKrw: prices.length ? Math.min(...prices) : null,
      condition: cond.split('\n').map((s) => s.trim()).filter(Boolean),
      completed: /완료/.test(cond),
      host: host.split('\n')[0],
      detailUrl: `${BASE}/one_booking/one_booking_normal_info.asp?room_idx=${room}`,
      fetchedAt,
    });
  }
  console.log(`페이지 ${p}: 조인 ${got.length}건`);
  const next = page.locator('.new_pagenate a.num.on + a.num, .new_pagenate a.num.on ~ a.num').first();
  if (!(await next.count())) break;
  await page.waitForTimeout(delay);
  await Promise.all([page.waitForLoadState('domcontentloaded'), next.click()]);
  await page.waitForTimeout(500);
}
await browser.close();

await mkdir('data', { recursive: true });
const day = fetchedAt.slice(0, 10);
await writeFile(`data/xgolf-join-${day}.json`, JSON.stringify(rows, null, 2));
await writeFile('data/xgolf-courses.json', JSON.stringify(courses, null, 2));
console.log(`완료: 조인 ${rows.length}건 (모집 중 ${rows.filter((r) => !r.completed).length}건), 골프장 목록 ${courses.length}곳`);
