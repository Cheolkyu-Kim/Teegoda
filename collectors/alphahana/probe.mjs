// 하나투어 상세를 왜 못 읽는지 확인: robots, 대표상품 화면의 버튼/출발일, 누른 뒤 주소와 '불포함' 유무. 키는 출력 안 함.
import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const rb = await (await fetch('https://www.hanatour.com/robots.txt')).text().catch(() => 'ERR');
console.log('ROBOTS ' + JSON.stringify(rb.slice(0, 1500)));
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const hs = D.items.filter((x) => x.s === '하나투어'); console.log('HANA n ' + hs.length);
const br = await chromium.launch(); const ctx = await br.newContext({ locale: 'ko-KR', viewport: { width: 1280, height: 900 } });
const api = []; ctx.on('response', (r) => { const u = r.url(); if (/hanatour\.com/.test(u) && /json/.test(r.headers()['content-type'] || '')) api.push(r.status() + ' ' + u.slice(0, 200)); });
for (const x of hs.slice(0, 3)) {
  api.length = 0; const pg = await ctx.newPage();
  console.log('URL ' + x.u.slice(0, 200) + ' | ' + x.t.slice(0, 40));
  await pg.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 45e3 }).catch((e) => console.log('GOTO ERR ' + e.message));
  await pg.waitForTimeout(8000);
  let t = await pg.evaluate(() => document.body.innerText);
  console.log('T1 len ' + t.length + ' 불포함 ' + /불\s*포\s*함/.test(t) + ' 상세일정 ' + /상세\s*일정/.test(t));
  console.log('T1 head ' + JSON.stringify(t.slice(0, 1500)));
  const btns = await pg.$$eval('a,button', (es) => es.map((e) => e.innerText.trim()).filter((s) => s && s.length < 30));
  console.log('BTNS ' + JSON.stringify([...new Set(btns)].slice(0, 120)));
  for (const lab of ['상세일정보기', '상세일정 보기', '상세보기', '예약하기']) {
    const l = pg.locator(`text=${lab}`).first();
    if (await l.count().catch(() => 0)) { const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), l.click({ timeout: 5000 }).catch((e) => console.log('CLICK ERR ' + e.message))]);
      const p2 = np || pg; await p2.waitForTimeout(8000); const t2 = await p2.evaluate(() => document.body.innerText).catch(() => '');
      console.log('CLICK ' + lab + ' -> ' + p2.url().slice(0, 200) + ' len ' + t2.length + ' 불포함 ' + /불\s*포\s*함/.test(t2));
      const k = t2.search(/불\s*포\s*함/); if (k >= 0) console.log('EXC ' + JSON.stringify(t2.slice(k, k + 800)));
      const g = t2.search(/호텔|숙박/); if (g >= 0) console.log('HOT ' + JSON.stringify(t2.slice(g, g + 300)));
      break; }
  }
  console.log('API ' + JSON.stringify(api.slice(0, 40)));
  await pg.close();
}
await br.close();
