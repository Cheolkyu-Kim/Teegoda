// 패키지 상세 페이지 원문 구조 확인(로그만). 알파 목록에서 제목이 맞는 상품 + 판매처마다 1개를 골라 상세 글 전체를 로그로 찍어요.
// 사용: node collectors/alphatext/probe.mjs "<제목 정규식>"  (키는 env CALC_ALPHA_KEY, 출력 안 함)
import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
if (K.length < 20) { console.log('키 없음'); process.exit(1); }
const re = new RegExp(process.argv.slice(2).join(' ') || '아유타야 프리미엄');
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const br = await chromium.launch();
const pg = await br.newPage({ locale: 'ko-KR' });
await pg.goto(`https://live.teegoda.com/a/${K}/list.html`, { waitUntil: 'networkidle', timeout: 60e3 });
const items = await pg.evaluate(() => (0, eval)('D').items.map((x) => ({ s: x.s, t: x.t, u: x.u, c: x.c })));
const pick = items.filter((x) => re.test(x.t)).slice(0, 1);
const seen = new Set(pick.map((x) => x.s));
if (!process.env.ONLY) for (const x of items) if (!seen.has(x.s) && (x.c === '태국' || x.c === '베트남')) { seen.add(x.s); pick.push(x); }
for (const x of pick) {
  const p = await br.newPage({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  try {
    await p.goto(x.u, { waitUntil: 'domcontentloaded', timeout: 45e3 }); await p.waitForTimeout(5000);
    for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(700); }
    const t = await p.evaluate(() => document.body.innerText);
    const imgs = await p.evaluate(() => [...document.images].filter((i) => i.naturalHeight > 1200).length);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('a,button,li')].map((e) => e.innerText.trim()).filter((s) => /일정|포함|불포함|호텔|안내|약관/.test(s) && s.length < 15).slice(0, 20));
    const links = await p.evaluate(() => [...document.querySelectorAll('a,button,[onclick]')].filter((e) => /자세히|상세일정|일정표/.test(e.innerText || '')).map((e) => [(e.innerText || '').trim().slice(0, 30), e.getAttribute('href') || '', (e.getAttribute('onclick') || '').slice(0, 160)]).slice(0, 12));
    console.log('LINKS ' + JSON.stringify(links));
    const det = await p.$('text=자세히 보기');
    if (det) { const before = br.contexts().flatMap((c) => c.pages()).length; await det.click().catch(() => {}); await p.waitForTimeout(5000); const pages = br.contexts().flatMap((c) => c.pages()); const last = pages.length > before ? pages[pages.length - 1] : p; const t2 = await last.evaluate(() => document.body.innerText).catch(() => ''); console.log('DETAIL url=' + last.url() + ' len=' + t2.length + ' imgs=' + (await last.evaluate(() => [...document.images].filter((i) => i.naturalHeight > 1200).map((i) => i.src.slice(0, 100))).catch(() => []))); const f2 = (last === p ? t2.slice(Math.max(0, t.length - 800)) : t2).replace(/\n\s*\n+/g, '\n').slice(0, 15000); for (let i = 0; i < f2.length; i += 1500) console.log('DTX ' + f2.slice(i, i + 1500).replace(/\n/g, ' ⏎ ')); }
    console.log(`\n##### ${x.s} | ${x.t} | len=${t.length} 긴이미지=${imgs} 탭=${JSON.stringify(tabs)}`);
    const flat = t.replace(/\n\s*\n+/g, '\n').slice(0, 24000);
    for (let i = 0; i < flat.length; i += 1500) console.log('TXT ' + flat.slice(i, i + 1500).replace(/\n/g, ' ⏎ '));
  } catch (e) { console.log(`##### ${x.s} 실패 ${e.message.slice(0, 150)}`); }
  await p.close();
}
await br.close();
