// 원가계산기 링크 읽기 점검(로그만): 패키지 상품 페이지를 (1) 서버 방식(HTML 그대로)과 (2) 브라우저로 그린 뒤 두 가지로 읽어
// 글자 수와 골프 관련 단어가 보이는지 비교합니다. 사용: node collectors/pkgprobe/probe.mjs "<url> <url> ..."
import { execSync } from 'node:child_process';
import { parsePackage } from '../../prototype/calc/engine.mjs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'inherit' });
const { readPackage } = await import('../../server/pkg.mjs');
// 셸에서 &가 끊기지 않게 'b64:<base64>' 로도 받습니다.
const urls = process.argv.slice(2).join(' ').split(/\s+/).filter(Boolean).map((a) => (a.startsWith('b64:') ? Buffer.from(a.slice(4), 'base64').toString('utf8') : a));
const kw = (t) => ['박', '홀', '골프', '호텔', '포함', '원'].map((k) => `${k}:${(t.match(new RegExp(k, 'g')) || []).length}`).join(' ');
for (const u of urls) {
  const r = await readPackage(u);
  const pp = r.text ? parsePackage((r.title || '') + '\n' + r.text, null) : null;
  if (pp) console.log('[읽은 값]', JSON.stringify({ title: r.title, len: (r.text||'').length, body: (r.text||'').slice(Math.max(0,(r.text||'').search(/일정|포함|요금|상품가/)), Math.max(0,(r.text||'').search(/일정|포함|요금|상품가/)) + 3000), nights: pp.nights, rounds: pp.rounds, dates: pp.dates, flights: pp.flights, prices: pp.prices.slice(0, 5), hotels: pp.hotels.slice(0, 3), unmatched: pp.unmatched }));
  console.log(`\n=== ${u}\n[서버] rendered=${!!r.rendered} ok=${r.ok} reason=${r.reason || ''} status=${r.status || ''} title=${(r.title || '').slice(0, 80)} len=${(r.text || '').length} ${kw(r.text || '')}`);
  if (r.text) console.log((r.text || '').slice(0, 600).replace(/\n/g, ' / '));
}
process.exit(0);
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'inherit' });
const { chromium } = await import('playwright');
const b = await chromium.launch();
for (const u of urls) {
  const pg = await b.newPage({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 TeegodaPackageCalc/1.0', locale: 'ko-KR' });
  try {
    const res = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 45e3 });
    await pg.waitForTimeout(12000);
    for (let i = 0; i < 6; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(800); }
    const t = await pg.evaluate(() => document.body.innerText);
    const imgs = await pg.evaluate(() => [...document.images].filter((i) => i.naturalHeight > 800).length);
    console.log(`\n=== ${u}\n[브라우저] status=${res?.status()} title=${(await pg.title()).slice(0, 80)} len=${t.length} 큰이미지=${imgs} ${kw(t)}`);
    const at = Math.max(0, t.search(/일정|포함|가격|상품가/));
    console.log(t.slice(0, 1200).replace(/\n+/g, ' / '));
    console.log('--- 중간 ---', t.slice(at, at + 2500).replace(/\n+/g, ' / '));
  } catch (e) { console.log(`\n=== ${u}\n[브라우저] 실패 ${e.message.slice(0, 200)}`); }
  await pg.close();
}
await b.close();
