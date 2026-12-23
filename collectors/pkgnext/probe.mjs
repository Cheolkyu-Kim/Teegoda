// 1회 점검(로그만) 5: 골프투어로·온라인투어 상세 화면에서 '불포함' 주변 글.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1800 } });
for (const u of ['https://www.golftouro.com/mall/index.html?mode=view&topcode=A&category=GF0605&kcode=GFTHA238298', 'https://www.golftouro.com/mall/index.html?mode=view&topcode=A&category=GF0801&kcode=GFVNM258672', 'https://www.onlinetour.co.kr/tour/w/event/view?eventCode=270102308459', 'https://www.onlinetour.co.kr/tour/w/goods/view?goodCode=OGAS26100017']) {
  const pg = await ctx.newPage();
  for (const [w, ms] of [['domcontentloaded', 1500], ['networkidle', 3000]]) {
    try { await pg.goto(u, { waitUntil: w, timeout: 45e3 }); await pg.waitForTimeout(ms); } catch (e) { console.log(' 오류', e.message.slice(0, 80)); }
    const t = await pg.evaluate(() => document.body.innerText);
    const idx = [...t.matchAll(/불\s*포\s*함/g)].map((m) => m.index);
    console.log(`\n=== ${u} [${w}] 글자 ${t.length} 불포함 위치 ${idx.join(',')}`);
    for (const i of idx.slice(0, 4)) console.log(' ---', JSON.stringify(t.slice(Math.max(0, i - 30), i + 260)));
  }
  await pg.close();
}
await b.close();
