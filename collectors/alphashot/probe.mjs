// 알파 패키지 모아보기 화면 캡처(모바일·PC) + 숫자 요약. 주소 키는 env CALC_ALPHA_KEY 로만 받고 출력하지 않아요. 캡처는 shots/ 에 저장(작업 결과물로 올림).
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
const K = process.env.CALC_ALPHA_KEY || '';
if (K.length < 20) { console.log('키 없음'); process.exit(1); }
const [C = '태국', M = '', N = '3', T = ''] = (process.argv[2] || '').split(',').filter((x, i, a) => a.length > 1 || x);
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
mkdirSync('shots', { recursive: true });
const br = await chromium.launch();
const U = `https://live.teegoda.com/a/${K}/list.html`;
for (const [nm, vp] of [['mobile', { width: 390, height: 844 }], ['pc', { width: 1280, height: 900 }]]) {
  const pg = await br.newPage({ viewport: vp, deviceScaleFactor: 2, isMobile: nm === 'mobile', hasTouch: nm === 'mobile', locale: 'ko-KR' });
  pg.on('pageerror', (e) => console.log('PAGEERR', String(e.stack || e).slice(0, 600))); pg.on('console', (m) => { if (m.type() === 'error') console.log('CONSERR', m.text().slice(0, 300)); });
  pg.on('pageerror', (e) => console.log(nm, '페이지 오류', e.message));
  await pg.goto(U, { waitUntil: 'networkidle', timeout: 60e3 });
  if (nm === 'mobile') {
    const s = await pg.evaluate(() => { const D = window.D || null; return null; });
    const sum = await pg.evaluate(() => { const D = (0, eval)('D'); const it = D.items; const m = document.getElementById('q-m').value;
      const by = {}; for (const x of it) { const b = (by[x.s] ||= { n: 0, ok: 0, part: 0, mon: 0, diy: 0, diyAir: 0, rest: 0 }); b.n++; if (x.st === 'ok') b.ok++; if (x.st === 'partial') b.part++; if (x.mo && x.mo[m]) b.mon++; const y = x.dy && x.dy[m]; if (y) { b.diy++; if (y.air) { b.diyAir++; if (x.st === 'ok') b.rest++; } } }
      const byc = {}; for (const x of it) { const b = (byc[x.c] ||= { n: 0, r: 0, ok: 0, part: 0, perR: 0, none: 0, unk: 0, diy: 0 }); b.n++; if (x.r) b.r++; b[{ ok: 'ok', partial: 'part', perRound: 'perR', none: 'none' }[x.st] || 'unk']++; if (x.dy) b.diy++; }
      const noR = it.filter((x) => !x.r && (x.c === '태국' || x.c === '베트남')).slice(0, 25).map((x) => x.s + ' | ' + x.t);
      const mana = it.filter((x) => /마나도/.test(x.t)).map((x) => x.c + ' | ' + x.t.slice(0, 30)); const named = it.filter((x) => x.dy && x.dy[m]).reduce((a, x) => (a[x.dy[m].named ? 'named' : 'est']++, a), { named: 0, est: 0 });
      return { m, total: it.length, rec: D.rec.length, by, byc, mana, named }; });
    console.log('요약', JSON.stringify(sum));
  }
  await pg.screenshot({ path: `shots/${nm}-1-home.png`, fullPage: false });
  await pg.screenshot({ path: `shots/${nm}-2-home-full.png`, fullPage: true });
  await pg.selectOption('#q-c', C); if (M) await pg.selectOption('#q-m', M); await pg.selectOption('#q-n', N);
  await pg.click('.go'); await pg.waitForTimeout(250); await pg.screenshot({ path: `shots/${nm}-2b-loading.png`, fullPage: false }); await pg.waitForTimeout(3500);
  await pg.screenshot({ path: `shots/${nm}-3-results.png`, fullPage: false });
  // 직접 예약 비교가 있는 첫 카드
  // 4번째 인자(제목 일부)가 있으면 그 카드를 찾아 찍어요. 목록에 없으면 '더 보기'를 눌러 가며 찾아요.
  if (T) { for (let i = 0; i < 15; i++) { const f = await pg.evaluate((T) => [...document.querySelectorAll('.pkc h4')].some((h) => h.textContent.includes(T)), T); if (f) break; const mb = await pg.$('text=더 보기'); if (!mb) break; await mb.click().catch(() => {}); await pg.waitForTimeout(600); }
    const got = await pg.evaluate((T) => { const c = [...document.querySelectorAll('.pkc')].find((e) => e.querySelector('h4').textContent.includes(T)); if (!c) return null; c.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); return c.innerText.replace(/\s+/g, ' '); }, T);
    console.log(nm, '찾은 카드', got ? got.slice(0, 1500) : '없음'); await pg.waitForTimeout(3500); const el = await pg.evaluateHandle((T) => [...document.querySelectorAll('.pkc')].find((e) => e.querySelector('h4').textContent.includes(T)) || document.body, T); await el.asElement().screenshot({ path: `shots/${nm}-5-pick.png` }); }
  const has = await pg.evaluate(() => { const c = [...document.querySelectorAll('.pkc')].find((e) => e.querySelector('.sumry') && !e.querySelector('.fx dd.no')) || [...document.querySelectorAll('.pkc')].find((e) => e.querySelector('.sumry')); if (c) { c.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); return c.querySelector('h4').textContent; } return null; });
  console.log(nm, '직접 예약 비교 카드', has);
  await pg.waitForTimeout(3500);
  await pg.screenshot({ path: `shots/${nm}-4-card.png`, fullPage: false });
  const txt = await pg.evaluate(() => [...document.querySelectorAll('.pkc')].slice(0, 6).map((c) => c.innerText.replace(/\s+/g, ' ')).join('\n---\n'));
  if (nm === 'mobile') console.log('카드 글자\n' + txt.slice(0, 3000));
  const ov = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log(nm, '가로 넘침', ov);
  console.log(nm, '사진', await pg.evaluate(() => ({ cards: document.querySelectorAll('.pkc').length, withImg: document.querySelectorAll('.pkc .pim img').length, loaded: [...document.querySelectorAll('.pkc .pim img')].filter((i) => i.complete && i.naturalWidth > 0).length })));
  await pg.close();
}
await br.close();
// 작업 결과물을 못 받는 환경용: 캡처를 로그에 나눠 적어요(base64).
for (const f of readdirSync('shots')) { const b = readFileSync('shots/' + f).toString('base64'); for (let i = 0; i * 3000 < b.length; i++) { const c = b.slice(i * 3000, (i + 1) * 3000); console.log('IMG', f, i, c); console.log('IMG', f, i, c); } }
