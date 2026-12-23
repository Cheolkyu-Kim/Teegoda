// 1회 점검(로그만) 2: 온라인투어·참좋은여행 골프 하위 목록 찾기.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1800 } });
const grab = async (pg) => pg.evaluate(() => [...document.querySelectorAll('a,[onclick],li,button')].map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 30), a.getAttribute('href') || '', a.getAttribute('onclick') || '']).filter(([t, h, o]) => (h + o).length > 3 && !/^#$|javascript:void/.test(h + o)));
const count = async (pg) => pg.evaluate(() => { const t = document.body.innerText; return { 글자: t.length, 가격: (t.match(/[\d,]{6,}\s*원/g) || []).length, PackageDetail: document.body.innerHTML.match(/PackageDetail\?ProCode=[^'"&]+/g)?.length || 0, startDay: document.body.innerHTML.match(/startDayChange\('[^']+'/g)?.length || 0, goodCode: [...new Set(document.body.innerHTML.match(/goodCode=[A-Z0-9]+/g) || [])].length, eventCode: [...new Set(document.body.innerHTML.match(/eventCode=\d+/g) || [])].length }; });
// 참좋은여행
{ const pg = await ctx.newPage(); await pg.goto('https://www.verygoodtour.com/Home/SubMain?MenuCode=1200201', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(4000);
  const L = (await grab(pg)).filter(([t, h, o]) => /MenuCode=1200|menuCode=1200|ProductList|Product\/List|골프/i.test(h + o + t));
  console.log('### 참좋은 링크', L.length); for (const l of L.slice(0, 60)) console.log('  ', JSON.stringify(l));
  const subs = [...new Set(L.map(([, h]) => h).filter((h) => /MenuCode=1200\d{3,}/i.test(h) && !/1200201$/.test(h)))].slice(0, 12);
  for (const h of subs) { const u = new URL(h, 'https://www.verygoodtour.com').href; await pg.goto(u, { waitUntil: 'networkidle', timeout: 45e3 }).catch(() => {}); await pg.waitForTimeout(3000); for (let i = 0; i < 3; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(800); } console.log(' 하위', u, JSON.stringify(await count(pg))); }
  await pg.close(); }
// 온라인투어
{ const pg = await ctx.newPage(); await pg.goto('https://www.onlinetour.co.kr/tour/w/main/golf', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(4000);
  const L = (await grab(pg)).filter(([t, h, o]) => /golf|골프|list|category|ctg/i.test(h + o + t));
  console.log('\n### 온라인투어 링크', L.length); for (const l of L.slice(0, 60)) console.log('  ', JSON.stringify(l));
  const html = await pg.content(); console.log(' tourClick 경로', [...new Set(html.match(/tourClick\('[^']+'\)/g) || [])].length, [...new Set((html.match(/\/tour\/w\/[a-z\/]+(\?[^'"]{0,60})?/g) || []))].slice(0, 30).join(' | '));
  await pg.close(); }
await b.close();
