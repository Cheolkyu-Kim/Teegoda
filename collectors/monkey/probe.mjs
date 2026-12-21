// 몽키트래블 호치민 골프 공개 화면을 한 번 열어 상품 상세(포함 내역·조건)를 출력합니다(저장 없음, 비교용 1회 확인).
import { chromium } from 'playwright';
const d = process.argv[2] || '2026-12-28';
const b = await chromium.launch();
const p = await b.newPage({ locale: 'ko-KR', viewport: { width: 1280, height: 2400 } });
const url = `https://www.monkeytravel.com/vn/ko/golf/golf/hochiminh/product/product_list.php?checkInDate=${d}`;
await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(600); }
const items = await p.evaluate(() => [...document.querySelectorAll('a,[onclick]')].filter(e => /\[호치민\]/.test(e.innerText || '')).map(e => ({ t: (e.innerText || '').split('\n').find(x => x.includes('[호치민]')), h: e.href || e.getAttribute('onclick') || '', html: e.outerHTML.slice(0, 300) })));
const seen = new Set(); const list = items.filter(x => !seen.has(x.t) && seen.add(x.t));
console.log(JSON.stringify(list, null, 1));
for (const it of list) {
  if (!it.h || !it.h.startsWith('http')) continue;
  try {
    const q = await b.newPage({ locale: 'ko-KR', viewport: { width: 1280, height: 2400 } });
    await q.goto(it.h, { waitUntil: 'networkidle', timeout: 60000 });
    for (let i = 0; i < 6; i++) { await q.mouse.wheel(0, 3000); await q.waitForTimeout(500); }
    const txt = await q.evaluate(() => document.body.innerText);
    console.log(`\n===== ${it.t} ${q.url()} =====\n${txt.slice(0, 15000)}`);
    await q.close();
  } catch (e) { console.log(`\n===== ${it.t} 실패: ${e.message}`); }
}
await b.close();
