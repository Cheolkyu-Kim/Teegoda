// 골프 패키지 판매처 3차 점검(로그만, 1회): 모두투어·인터파크·한진관광·롯데관광. 후보 주소와 사이트 검색('골프')으로 골프 상품이 보이는지 확인.
import { execSync } from 'node:child_process';
console.log(execSync('for h in www.kaltour.com kaltour.com www.hanjintravel.com www.modetour.com tour.interpark.com travel.interpark.com; do echo "$h $(getent hosts $h | head -1)"; done').toString());
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const robots = async (u) => { try { const r = await fetch(new URL('/robots.txt', u), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15e3) }); return `${r.status} ${(await r.text()).replace(/\s+/g, ' ').slice(0, 300)}`; } catch (e) { return 'ERR ' + e.message.slice(0, 60); } };
const C = [
  ['모두투어', ['https://www.modetour.com/', 'https://www.modetour.com/package/golf', 'https://www.modetour.com/search?keyword=%EA%B3%A8%ED%94%84', 'https://m.modetour.com/']],
  ['인터파크투어', ['https://tour.interpark.com/', 'https://travel.interpark.com/tour/golf', 'https://tour.interpark.com/golf', 'https://nol.interpark.com/tour', 'https://nol.yanolja.com/search?keyword=%EA%B3%A8%ED%94%84%ED%8C%A8%ED%82%A4%EC%A7%80']],
  ['한진관광', ['https://www.kaltour.com/', 'http://www.kaltour.com/', 'https://www.hanjintravel.com/']],
  ['롯데관광', ['https://www.lottetour.com/search?keyword=%EA%B3%A8%ED%94%84', 'https://www.lottetour.com/area/848']],
];
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
for (const [n, us] of C) {
  console.log(`\n##### ${n}`);
  for (const u of us) {
    const pg = await ctx.newPage();
    try {
      const r = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(9000);
      for (let i = 0; i < 3; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1000); }
      const t = await pg.evaluate(() => document.body.innerText);
      const golfLinks = await pg.$$eval('a', (as) => [...new Set(as.map((a) => `${a.innerText.trim().replace(/\s+/g, ' ').slice(0, 25)}→${a.href.slice(0, 110)}`))].filter((s) => /골프|golf/i.test(s)).slice(0, 8));
      const prices = [...t.matchAll(/(\d{1,3}(?:,\d{3}){1,2})\s*원/g)].map((m) => +m[1].replace(/,/g, '')).filter((p) => p >= 300000);
      const titles = t.split('\n').map((s) => s.trim()).filter((s) => /골프/.test(s) && /(\d\s*일|\d박|홀|라운드)/.test(s) && s.length < 90).slice(0, 4);
      console.log(`- ${u} → ${r?.status()} ${pg.url().slice(0, 100)} 글자 ${t.length}\n  골프 링크: ${golfLinks.join(' | ') || '없음'}\n  30만원+ 가격 ${prices.length}개 · 골프 상품명: ${titles.join(' / ') || '없음'}`);
    } catch (e) { console.log(`- ${u} → 오류 ${e.message.slice(0, 90)}`); }
    await pg.close();
  }
  console.log(`  robots: ${await robots(us[0])}`);
}
await b.close();
