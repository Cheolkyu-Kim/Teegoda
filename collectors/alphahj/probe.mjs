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
const list = hj.slice(0, 50); const res = {}; const t00 = Date.now();
const w = async () => { const pg = await ctx.newPage(); while (list.length) { const x = list.shift(); const t0 = Date.now();
  try { const r = await pg.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 40e3 });
    const ok = await pg.waitForFunction(() => /불\s*포\s*함/.test(document.body.innerText), null, { timeout: 12e3 }).then(() => 1).catch(() => 0);
    await pg.waitForTimeout(1500); const t = await pg.evaluate(() => document.body.innerText); const k = t.indexOf(x.t.slice(0, 12));
    const key = 's' + (r && r.status()) + ' bul' + ok + ' title' + (k >= 0 ? 1 : 0) + ' len' + (t.length > 3000 ? 'big' : 'small');
    res[key] = (res[key] || 0) + 1; if (k < 0) console.log('NOTITLE', JSON.stringify(x.t.slice(0, 12)), JSON.stringify(t.replace(/\s+/g, ' ').slice(300, 600)));
  } catch (e) { const key = 'ERR ' + e.message.slice(0, 60); res[key] = (res[key] || 0) + 1; }
  console.log('T', Math.round((Date.now() - t0) / 1000)); } await pg.close(); };
await Promise.all([1, 2, 3, 4, 5].map(w));
console.log('RES', JSON.stringify(res), Math.round((Date.now() - t00) / 1000));
await br.close();
