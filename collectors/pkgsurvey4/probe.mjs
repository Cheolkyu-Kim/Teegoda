// 4차 점검(로그만, 1회): 모두투어·NOL·한진관광 메뉴 링크 전체와 사이트맵에서 '골프' 찾기.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const get = async (u) => { try { const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20e3) }); return [r.status, await r.text()]; } catch (e) { return [0, '']; } };
// NOL 사이트맵에서 골프 상품 주소
const [s1, idx] = await get('https://nol.yanolja.com/sitemap-index.xml');
const maps = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
console.log('NOL sitemap', s1, maps.length, maps.slice(0, 12).join(' '));
for (const m of maps.filter((x) => /tour|package|pkg|travel/i.test(x)).slice(0, 6)) { const [st, x] = await get(m); const locs = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((k) => k[1]); console.log(' ', m, st, locs.length, '골프:', locs.filter((l) => /golf|%EA%B3%A8%ED%94%84/i.test(l)).slice(0, 3).join(' ')); }
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1600 } });
for (const u of ['https://www.modetour.com/', 'https://nol.yanolja.com/', 'https://www.hanjintravel.com/']) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(9000);
    // 메뉴를 열어 숨은 링크도 보이게: 전체메뉴/햄버거 버튼 누르기
    for (const sel of ['text=전체메뉴', '[aria-label*="메뉴"]', 'button:has-text("메뉴")', 'text=해외여행', 'text=패키지']) { try { await pg.click(sel, { timeout: 2000 }); await pg.waitForTimeout(1500); } catch {} }
    const as = await pg.$$eval('a', (as) => [...new Set(as.map((a) => `${(a.innerText || a.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 18)}→${a.getAttribute('href') || ''}`))]);
    const html = await pg.content();
    console.log(`\n##### ${u} 링크 ${as.length}개, HTML 안 '골프' ${(html.match(/골프/g) || []).length}회`);
    console.log(' 골프:', as.filter((s) => /골프|golf/i.test(s)).slice(0, 10).join(' | ') || '없음');
    console.log(' 패키지·해외:', as.filter((s) => /패키지|해외|package|pkg/i.test(s)).slice(0, 15).join(' | '));
    const ctxs = [...html.matchAll(/.{0,80}골프.{0,80}/g)].map((m) => m[0].replace(/\s+/g, ' ')).slice(0, 4);
    console.log(' HTML 골프 문맥:', ctxs.join(' ## '));
  } catch (e) { console.log(u, '오류', e.message.slice(0, 90)); }
  await pg.close();
}
await b.close();
