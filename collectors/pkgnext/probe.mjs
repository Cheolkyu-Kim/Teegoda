// 1회 점검(로그만) 3: 참좋은여행 골프 나라별 목록 카드 구조, 온라인투어 골프 화면의 탭·전체 목록.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1800 } });
const cards = (pg) => pg.evaluate(() => { const out = []; for (const el of document.querySelectorAll('a,li,div,tr')) { const x = el.innerText || ''; if (x.length < 400 && x.length > 15 && /[\d,]{6,}\s*원/.test(x) && ![...el.children].some((c) => /[\d,]{6,}\s*원/.test(c.innerText || '') && (c.innerText || '').length > 15)) { const a = el.closest('a,[onclick]') || el.querySelector('a,[onclick]'); out.push([el.tagName, el.className.toString().slice(0, 30), a ? (a.getAttribute('href') || '') + ' ' + (a.getAttribute('onclick') || '') : '', el.outerHTML.match(/(?:onclick|href)="[^"]{0,140}"/g)?.slice(0, 3).join(' ') || '', x.replace(/\s+/g, ' ').slice(0, 170)]); } } return out; });
const api = []; ctx.on('response', async (r) => { if (/json/.test(r.headers()['content-type'] || '')) { const t = await r.text().catch(() => ''); if (/골프/.test(t)) api.push(`${r.request().method()} ${r.url().slice(0, 160)} | ${(r.request().postData() || '').slice(0, 300)} | ${t.length}자 ${t.slice(0, 250).replace(/\s+/g, ' ')}`); } });
for (const mc of ['120020101', '120020102']) { const pg = await ctx.newPage(); await pg.goto(`https://www.verygoodtour.com/Product/PackageList?menuCode=${mc}`, { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(5000);
  for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(1000); }
  const c = await cards(pg); console.log(`\n### 참좋은 ${mc} 카드 ${c.length}`); for (const x of c.slice(0, 8)) console.log('  ', JSON.stringify(x));
  const more = await pg.$$eval('a,button', (as) => as.filter((a) => /더보기|다음|more/i.test(a.innerText)).map((a) => a.innerText.trim() + ' ' + (a.getAttribute('onclick') || a.getAttribute('href') || '')).slice(0, 5)); console.log(' 더보기', more.join(' | '));
  await pg.close(); }
console.log('\n참좋은 데이터 요청', api.length); for (const a of api.slice(0, 6)) console.log('  ', a); api.length = 0;
{ const pg = await ctx.newPage(); await pg.goto('https://www.onlinetour.co.kr/tour/w/main/golf', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(4000);
  const L = await pg.evaluate(() => [...document.querySelectorAll('a,[onclick],li,button')].map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 30), a.getAttribute('href') || '', a.getAttribute('onclick') || '']).filter(([t, h, o]) => /골프|golf|tab|Tab/i.test(t + h + o) && (h + o).length > 3));
  console.log('\n### 온라인투어 골프 관련', L.length); for (const l of L.slice(0, 40)) console.log('  ', JSON.stringify(l));
  const tabs = await pg.$$eval('[class*=tab] a, [class*=tab] li, [role=tab]', (as) => as.map((a) => a.innerText.trim()).filter(Boolean).slice(0, 30)); console.log(' 탭', tabs.join(' | '));
  const c = await cards(pg); console.log(' 카드', c.length); for (const x of c.slice(0, 20)) console.log('  ', JSON.stringify(x).slice(0, 260));
  console.log(' 데이터 요청', api.length); for (const a of api.slice(0, 6)) console.log('  ', a);
  await pg.close(); }
await b.close();
