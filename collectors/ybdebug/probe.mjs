// 노랑풍선 골프 나라별 목록 구조 확인(로그만).
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const b = await chromium.launch(); const pg = await (await b.newContext({ locale: 'ko-KR', viewport: { width: 1440, height: 1800 } })).newPage();
const json = []; pg.on('response', async (r) => { if (/json/.test(r.headers()['content-type'] || '')) { try { const t = await r.text(); if (/goodsCd|goodsNm/i.test(t)) json.push([r.request().method(), r.url(), r.request().postData()?.slice(0, 300), t.length, t.slice(0, 500)]); } catch {} } });
await pg.goto('https://prdt.ybtour.co.kr/product/localList?menu=GLF&dspSid=AHCA000', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(9000);
for (let i = 0; i < 5; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1000); }
console.log('URL', pg.url());
console.log('a goodsCd', await pg.$$eval('a', (as) => as.filter((a) => /goodsCd/.test(a.href)).length));
console.log('onclick 예', (await pg.$$eval('[onclick]', (es) => es.map((e) => e.getAttribute('onclick')).filter((s) => /goods|Goods|detail/.test(s)).slice(0, 5))).join(' || '));
const t = await pg.evaluate(() => document.body.innerText); console.log('글자', t.length, '가격', (t.match(/\d{1,3}(,\d{3})+\s*원/g) || []).length, '|', t.split('\n').filter((l) => /골프|CC/.test(l) && /\d일/.test(l)).slice(0, 4).join(' / '));
for (const j of json.slice(0, 4)) console.log('JSON', j[0], j[1].slice(0, 160), 'body=', j[2], j[3], j[4].replace(/\s+/g, ' '));
const card = await pg.evaluate(() => { const e = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /골프/.test(x.textContent) && /\d일/.test(x.textContent)); if (!e) return ''; let c = e; for (let i = 0; i < 5; i++) c = c.parentElement || c; return c.outerHTML.slice(0, 1500); });
console.log('카드 HTML', card.replace(/\s+/g, ' '));
await b.close();
