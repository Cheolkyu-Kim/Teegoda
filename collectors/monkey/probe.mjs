// 몽키트래블 호치민 골프 상세의 티타임 표(공개 화면)를 한 번 열어 출력합니다(저장 없음, 비교용 1회 확인).
import { chromium } from 'playwright';
const ids = { '탄손녓': 1076764997, '빈펄레만': 1076869810, '롱탄': 1076765091, '에메랄드': 1076765100, '트윈도브': 1076765103, '투득': 1076765099, '하모니': 1076784449, '송베': 1076765097, '동나이': 1076765102, '웨스트레이크': 1076837675, '로얄롱안': 1076869339, '로얄아일랜드': 1076867270 };
const jobs = [];
for (const [n, id] of Object.entries(ids)) jobs.push([n, id, '2026-12-28']);
for (const n of ['하모니', '로얄롱안', '웨스트레이크']) jobs.push([n, ids[n], '2026-12-30']);
const b = await chromium.launch();
for (const [n, id, d] of jobs) {
  const q = await b.newPage({ locale: 'ko-KR', viewport: { width: 1280, height: 2400 } });
  try {
    await q.goto(`https://www.monkeytravel.com/vn/ko/golf/golf/hochiminh/product/product_detail.php?product_id=${id}&checkInDate=${d}`, { waitUntil: 'networkidle', timeout: 60000 });
    const before = await q.evaluate(() => document.body.innerText);
    const btn = q.getByText('티타임 검색', { exact: true }).first();
    if (await btn.count()) { await btn.click().catch(() => {}); await q.waitForLoadState('networkidle').catch(() => {}); await q.waitForTimeout(3000); }
    const after = await q.evaluate(() => document.body.innerText);
    const i = after.indexOf('실시간 예약'); const j = after.indexOf('코스 정보');
    console.log(`\n===== ${n} ${d} =====\n${i >= 0 && j > i ? after.slice(i, j) : after.slice(0, 6000)}`);
  } catch (e) { console.log(`\n===== ${n} ${d} 실패: ${e.message}`); }
  await q.close();
}
await b.close();
