// 여행사 상세 화면의 호텔 정보(영문 이름·주소·별) 위치 확인(로그만). 키 출력 안 함.
import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const pick = [D.items.find((x) => x.s === '한진관광' && /타이페이|타이베이/.test(x.t)), D.items.find((x) => x.s === '한진관광' && /호이아나/.test(x.t)), D.items.find((x) => x.s === '노랑풍선' && /ATG1119/.test(x.u)), D.items.find((x) => x.s === '노랑풍선' && /CNG2058/.test(x.u))].filter(Boolean);
const br = await chromium.launch();
for (const x of pick) {
  const ctx = await br.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  const pg = await ctx.newPage(); const reqs = [];
  pg.on('response', async (r) => { const u = r.url(); if (/hotel|htl|lodg|accom|stay/i.test(u) && !/\.(png|jpe?g|webp|gif|css|js)(\?|$)/i.test(u)) { let b = ''; try { b = (await r.text()).slice(0, 700); } catch {} reqs.push([r.request().method(), u.slice(0, 200), b.replace(/\s+/g, ' ')]); } });
  console.log('##### ' + x.s + ' | ' + x.t.slice(0, 40) + ' | ' + x.u);
  try { await pg.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 45e3 }); await pg.waitForTimeout(6000);
    for (let i = 0; i < 8; i++) { await pg.mouse.wheel(0, 2500); await pg.waitForTimeout(600); }
    const t = await pg.evaluate(() => document.body.innerText);
    for (const kw of ['호텔명', '숙소', '호텔 정보', '예정호텔', '숙박']) { let k = -1, n = 0; while ((k = t.indexOf(kw, k + 1)) >= 0 && n < 3) { console.log('AROUND[' + kw + '] ' + JSON.stringify(t.slice(Math.max(0, k - 80), k + 300))); n++; } }
    const links = await pg.evaluate(() => [...document.querySelectorAll('a,button,span,[onclick]')].filter((e) => /호텔|리조트|HOTEL|Hotel|Resort/.test(e.innerText || '') && (e.innerText || '').length < 80 && (e.tagName === 'A' || e.onclick || e.getAttribute('onclick') || getComputedStyle(e).cursor === 'pointer')).map((e) => [e.tagName, (e.innerText || '').trim().slice(0, 70), (e.getAttribute('onclick') || e.getAttribute('href') || '').slice(0, 150)]).slice(0, 10));
    console.log('LINKS ' + JSON.stringify(links));
    if (links.length) { const el = pg.locator(`text=${links[0][1].split('\n')[0]}`).first(); await el.click({ timeout: 5000 }).catch((e) => console.log('CLICKERR ' + e.message.slice(0, 80))); await pg.waitForTimeout(3000);
      const d = await pg.evaluate(() => { const m = [...document.querySelectorAll('[role=dialog],.modal,.popup,.layer,[class*=modal],[class*=popup],[class*=layer]')].filter((e) => e.offsetHeight > 100); return m.map((e) => e.innerText.replace(/\s+/g, ' ').slice(0, 800)); });
      console.log('DIALOG ' + JSON.stringify(d.slice(0, 2))); }
  } catch (e) { console.log('ERR ' + e.message.slice(0, 100)); }
  for (const r of reqs.slice(0, 8)) console.log('REQ ' + JSON.stringify(r));
  await ctx.close();
}
await br.close();
