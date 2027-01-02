// 한진관광 상세 읽기 점검(로그만). 키 출력 안 함.
import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const hj = D.items.filter((x) => x.s === '한진관광');
console.log('HJ', hj.length, 'st', JSON.stringify(hj.reduce((a, x) => (a[x.st] = (a[x.st] || 0) + 1, a), {})));
const br = await chromium.launch();
const ctx = await br.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
for (const x of hj.filter((_, i) => i % 14 === 0).slice(0, 2)) {
  const pg = await ctx.newPage(); const t0 = Date.now();
  try { const r = await pg.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 40e3 });
    const ok = await pg.waitForFunction(() => /불\s*포\s*함/.test(document.body.innerText), null, { timeout: 20e3 }).then(() => 1).catch(() => 0);
    const t = await pg.evaluate(() => document.body.innerText);
    const k = t.search(/불\s*포\s*함/); console.log('AROUND', JSON.stringify(t.slice(Math.max(0,k-300), k+600)));
    console.log('TAIL', JSON.stringify(t.slice(-1500)));
    const btn = await pg.evaluate(() => [...document.querySelectorAll('a,button,li,[role=tab]')].map((e) => (e.innerText||'').trim()).filter((s) => s && s.length < 20).slice(0, 120)); console.log('BTN', JSON.stringify(btn));
    for (let i = 0; i < 10; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(800); } const t3 = await pg.evaluate(() => document.body.innerText); console.log('AFTERSCROLL', t3.length);
    console.log('P', r && r.status(), ok, Math.round((Date.now() - t0) / 1000) + 's', t.length, JSON.stringify(t.replace(/\s+/g, ' ').slice(0, 300)), x.u.slice(-40));
  } catch (e) { console.log('ERR', e.message.slice(0, 120)); }
  await pg.close();
}
await br.close();
