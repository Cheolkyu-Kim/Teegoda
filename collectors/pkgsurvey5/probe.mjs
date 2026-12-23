// 5차 점검(로그만, 1회): 메뉴 버튼을 눌러 골프 상품 목록으로 이동해 봅니다(모두투어·한진관광·NOL 해외패키지).
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1600 } });
async function report(pg, label) {
  await pg.waitForTimeout(8000); for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1000); }
  const t = await pg.evaluate(() => document.body.innerText);
  const prices = [...t.matchAll(/(\d{1,3}(?:,\d{3}){1,2})\s*원/g)].map((m) => +m[1].replace(/,/g, '')).filter((p) => p >= 300000);
  const titles = t.split('\n').map((s) => s.trim()).filter((s) => /골프|CC|C\.C/.test(s) && /(\d\s*일|\d박|홀|라운드)/.test(s) && s.length < 90).slice(0, 5);
  const links = await pg.$$eval('a', (as) => as.map((a) => a.href).filter((h) => /detail|goods|product|pkg|view/i.test(h)).slice(0, 3));
  console.log(`- ${label}: ${pg.url().slice(0, 140)} 글자 ${t.length}\n  30만원+ 가격 ${prices.length}개 (${prices.slice(0, 4).join(', ')}) 로그인 문구 ${/로그인이 필요|로그인 후/.test(t)}\n  상품명: ${titles.join(' / ') || '없음'}\n  상세 링크 예: ${links.join(' ') || '없음'}`);
}
async function clickTo(u, sels, label) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(8000);
    for (const s of sels) {
      const el = pg.locator(s).first();
      if (!(await el.count())) { console.log(`  (못 찾음: ${s})`); continue; }
      await el.scrollIntoViewIfNeeded().catch(() => {}); await el.hover().catch(() => {}); await pg.waitForTimeout(800);
      await Promise.all([pg.waitForLoadState('domcontentloaded').catch(() => {}), el.click({ timeout: 5000, force: true }).catch((e) => console.log('  클릭 실패', s, e.message.slice(0, 60)))]);
      await pg.waitForTimeout(2500);
    }
    await report(pg, label);
  } catch (e) { console.log(label, '오류', e.message.slice(0, 100)); }
  await pg.close();
}
console.log('##### 모두투어');
await clickTo('https://www.modetour.com/', ['[role=button]:text-is("골프여행")', 'text=골프여행'], '골프여행 메뉴');
await clickTo('https://www.modetour.com/', ['[role=button]:has-text("해외골프")'], '해외골프 버튼');
await clickTo('https://www.modetour.com/', ['[role=button]:text-is("골프 서비스")'], '골프 서비스 버튼');
console.log('##### 한진관광');
await clickTo('https://www.hanjintravel.com/', ['button[data-button-link-label="THE 테마팩>골프"]'], 'THE 테마팩>골프');
await clickTo('https://www.hanjintravel.com/', ['button.gnb__2depth-link:has-text("골프")', '.gnb__3depth button:not(:has-text("참관"))'], '패키지>골프 첫 하위');
const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(6000);
console.log('  한진 골프 메뉴 라벨:', (await pg.$$eval('[data-button-link-label*="골프"]', (es) => es.map((e) => e.getAttribute('data-button-link-label')))).join(' | '));
await pg.close();
console.log('##### NOL 해외패키지');
const p2 = await ctx.newPage(); await p2.goto('https://content.yanolja.com/event/2185', { waitUntil: 'domcontentloaded' }).catch(() => {}); await report(p2, '해외패키지 이벤트'); 
console.log('  골프 링크:', (await p2.$$eval('a', (as) => as.map((a) => `${a.innerText.trim().slice(0, 20)}→${a.href.slice(0, 100)}`).filter((s) => /골프|golf/i.test(s)).slice(0, 6))).join(' | ') || '없음');
await b.close();
