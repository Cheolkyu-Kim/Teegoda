// 1회 점검(로그만) 5: 한진 상세 화면 경로 찾기 (사이트 스크립트 속 경로 이름) + 후보 주소 열어 보기.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const pg = await ctx.newPage(); const js = new Set();
pg.on('response', (r) => { if (/\.js(\?|$)/.test(r.url()) && r.url().includes('hanjintravel')) js.add(r.url()); });
await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(3000);
const paths = new Map();
for (const u of js) { const t = await (await fetch(u)).text().catch(() => ''); for (const m of t.matchAll(/["'`](\/(?:dp|gd|goods|product|pkg|package)\/[A-Za-z0-9_\/-]*(?:[Dd]etail|[Vv]iew)[A-Za-z0-9_\/-]*)[?"'`]/g)) paths.set(m[1], (paths.get(m[1]) || 0) + 1);
  for (const m of t.matchAll(/.{80}evtNo.{80}/g)) if (/detail|Detail|path|push/.test(m[0])) paths.set('ctx: ' + m[0].replace(/\s+/g, ' '), 1); }
console.log('스크립트', js.size, '개'); for (const [p, n] of [...paths].slice(0, 40)) console.log(' ', n, p.slice(0, 250));
const cand = [...paths.keys()].filter((p) => !p.startsWith('ctx') && /[Dd]etail/.test(p)).slice(0, 6);
for (const p of cand) for (const q of ['gdsNo=KWJPN0234&evtNo=OP202701250756', 'gdsNo=KWJPN0234']) {
  const u = `https://www.hanjintravel.com${p}?${q}`; await pg.goto(u, { waitUntil: 'networkidle', timeout: 45e3 }).catch(() => {}); await pg.waitForTimeout(5000);
  const t = await pg.evaluate(() => document.body.innerText); console.log('\n시도', u, '→ 글자', t.length, '우베 있음', t.includes('우베'), '|', t.replace(/\s+/g, ' ').slice(0, 120));
}
await b.close();
