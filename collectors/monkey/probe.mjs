// 몽키트래블 호치민 골프 목록 공개 화면을 날짜별로 한 번씩 열어 보이는 글자만 출력합니다(저장 없음, 비교용 1회 확인).
import { chromium } from 'playwright';
const dates = (process.argv[2] || '2026-12-28,2026-12-29,2026-12-30,2026-12-31').split(',');
const b = await chromium.launch();
const p = await b.newPage({ locale: 'ko-KR', viewport: { width: 1280, height: 2400 } });
for (const d of dates) {
  const url = `https://www.monkeytravel.com/vn/ko/golf/golf/hochiminh/product/product_list.php?checkInDate=${d}`;
  try {
    await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(800); }
    const txt = await p.evaluate(() => document.body.innerText);
    const links = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="product"]')].map(a => a.href))].slice(0, 80));
    console.log(`\n===== ${d} =====\n${txt}\n----- links -----\n${links.join('\n')}`);
  } catch (e) { console.log(`\n===== ${d} 실패: ${e.message}`); }
}
await b.close();
