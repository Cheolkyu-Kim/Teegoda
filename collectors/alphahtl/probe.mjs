import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const yb = D.items.filter((x) => x.s === '노랑풍선'); const pick = yb.filter((_, i) => i % 17 === 0).slice(0, 8);
const br = await chromium.launch(); const ctx = await br.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
for (const x of pick) { const pg = await ctx.newPage();
  try { await pg.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 45e3 }); await pg.waitForTimeout(5000);
    const r = await pg.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.children.length <= 3 && e.previousElementSibling && /^\s*숙소\s*$/.test(e.previousElementSibling.innerText || '')).map((e) => [e.tagName, (e.innerText || '').trim().slice(0, 60), e.innerHTML.replace(/\s+/g, ' ').slice(0, 200)]).slice(0, 4));
    console.log('S ' + x.u.slice(-8) + ' ' + JSON.stringify(r));
  } catch (e) { console.log('ERR ' + e.message.slice(0, 80)); } await pg.close(); }
await br.close();
