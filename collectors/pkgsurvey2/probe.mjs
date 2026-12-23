// 골프 패키지 판매처 2차 점검(로그만, 1회): 골프 목록에서 상품 수와 상세 링크를 모으고, 상세 2개를 원가계산기 읽기(server/pkg.mjs, robots 지킴)로 읽어 봅니다.
import { execSync } from 'node:child_process';
import { parsePackage } from '../../prototype/calc/engine.mjs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { readPackage } = await import('../../server/pkg.mjs');
const { chromium } = await import('playwright');
const LISTS = [
  ['하나투어', 'https://www.hanatour.com/package/international-golf'],
  ['노랑풍선', 'https://www.ybtour.co.kr/submain/pkg/AH00000'],
  ['참좋은여행', 'https://www.verygoodtour.com/Home/SubMain?MenuCode=1200201'],
  ['교원투어', 'https://www.kyowontour.com/display/masterMain?menuCode=M570203'],
  ['온라인투어', 'https://www.onlinetour.co.kr/tour/w/main/golf'],
  ['골프투어로', 'https://www.golftouro.com/mall/?mode=list&topcode=A&category=GF06'],
  ['모두투어', 'https://www.modetour.com/'],
  ['NOL(인터파크)', 'https://nol.yanolja.com/'],
  ['한진관광', 'https://kaltour.com/'],
];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
for (const [n, u] of LISTS) {
  const pg = await ctx.newPage();
  console.log(`\n##### ${n} ${u}`);
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(7000);
    for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1200); }
    if (/modetour|yanolja|kaltour/.test(u)) {
      const all = await pg.$$eval('a', (as) => as.map((a) => `${a.innerText.trim().replace(/\s+/g, ' ').slice(0, 20)}→${a.href.slice(0, 100)}`).filter((s) => /골프|golf/i.test(s)).slice(0, 10));
      console.log('골프 링크:', all.join(' | ') || '없음', '| 화면 글자', (await pg.evaluate(() => document.body.innerText.length)));
      await pg.close(); continue;
    }
    const links = await pg.$$eval('a', (as) => [...new Map(as.map((a) => [a.href, a.innerText.trim().replace(/\s+/g, ' ')])).entries()]
      .filter(([h, t]) => /^https?:/.test(h) && /골프|CC|홀/.test(t) && /\d\s*일|\d박/.test(t)));
    const onclick = await pg.$$eval('[onclick]', (es) => es.map((e) => e.getAttribute('onclick')).filter((s) => /goods|pkg|detail|view|Product/i.test(s)).slice(0, 3));
    console.log(`상세 링크 ${links.length}개`, links.slice(0, 3).map(([h, t]) => `${t.slice(0, 40)}→${h.slice(0, 140)}`).join(' | '), onclick.length ? `| onclick 예: ${onclick.join(' ; ').slice(0, 200)}` : '');
    for (const [h] of links.slice(0, 2)) {
      const r = await readPackage(h);
      const pp = r.text ? parsePackage((r.title || '') + '\n' + r.text, null) : null;
      console.log(`  상세 ${h.slice(0, 140)}\n   ok=${r.ok} reason=${r.reason || ''} rendered=${!!r.rendered} len=${(r.text || '').length}` + (pp ? ` 박=${pp.nights} 라운드=${pp.rounds} 가격=${pp.prices.slice(0, 3)} 날짜=${pp.dates.slice(0, 3)} 항공=${pp.flights.slice(0, 2)} 호텔=${pp.hotels.slice(0, 2)} 골프장후보=${(pp.unmatched || []).slice(0, 4)}` : ''));
    }
  } catch (e) { console.log('오류', e.message.slice(0, 120)); }
  await pg.close();
}
await b.close();
process.exit(0);
