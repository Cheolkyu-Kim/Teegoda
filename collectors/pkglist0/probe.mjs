// 패키지 목록 데이터 출처 점검(로그만, 1회): 목록 화면이 부르는 JSON 주소와 메뉴(나라별) 주소를 찾습니다.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1800 } });
async function sniff(u, label, extra) {
  const pg = await ctx.newPage(); const seen = [];
  pg.on('response', async (r) => { const ct = r.headers()['content-type'] || ''; if (!/json/.test(ct)) return; try { const t = await r.text(); if (/골프|pkgCd|goodsCd|prdNo|saleProd|price/i.test(t)) seen.push([r.request().method(), r.url(), t.length, t.slice(0, 400).replace(/\s+/g, ' '), r.request().postData()?.slice(0, 300) || '']); } catch {} });
  console.log(`\n##### ${label} ${u}`);
  try { await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(9000); for (let i = 0; i < 5; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1200); }
    if (extra) await extra(pg);
    for (const s of seen.slice(0, 8)) console.log(`- ${s[0]} ${s[1].slice(0, 200)} (${s[2]}자)${s[4] ? ' body=' + s[4] : ''}\n   ${s[3]}`);
    if (!seen.length) console.log('JSON 없음');
  } catch (e) { console.log('오류', e.message.slice(0, 100)); }
  await pg.close();
}
await sniff('https://www.hanatour.com/package/international-golf', '하나투어 해외골프', async (pg) => {
  const tabs = await pg.$$eval('a,button,li', (es) => [...new Set(es.map((e) => e.innerText.trim()).filter((t) => t && t.length < 12 && /(태국|베트남|필리핀|일본|중국|라오스|말레이|대만|인도네시아|괌|사이판|캄보디아)/.test(t)))].slice(0, 20));
  console.log('나라 탭:', tabs.join(', '));
  // 첫 상품 눌러 상세 주소 확인
  const it = pg.locator('text=/골프 \\d일/').first(); if (await it.count()) { const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), it.click({ force: true }).catch(() => {})]); await pg.waitForTimeout(4000); console.log('상세 주소:', (np || pg).url()); if (np) await np.close(); }
});
await sniff('https://www.hanjintravel.com/dp/display/displayList?siteNo=1000000010&dspCtgNo=1000003206', '한진 태국 골프', async (pg) => {
  const it = pg.locator('text=치앙마이 골프 5일').first(); if (await it.count()) { const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), it.click({ force: true }).catch(() => {})]); await pg.waitForTimeout(5000); console.log('상세 주소:', (np || pg).url()); }
  const pg2 = await ctx.newPage(); await pg2.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded' }); await pg2.waitForTimeout(5000);
  const labs = await pg2.$$eval('[data-button-link-label]', (es) => es.map((e) => e.getAttribute('data-button-link-label').trim()).filter((l) => /^골프>/.test(l) && !/참관/.test(l)));
  console.log('한진 골프 메뉴:', labs.join(' | ')); await pg2.close();
});
// 노랑풍선·골프투어로: 골프 메뉴(나라별) 주소
for (const [n, u, re] of [['노랑풍선', 'https://www.ybtour.co.kr/submain/pkg/AH00000', /pkg\/list|localList|submain\/pkg|dspSid/], ['골프투어로', 'https://www.golftouro.com/', /mode=list&topcode=A&category=GF/]]) {
  const pg = await ctx.newPage(); await pg.goto(u, { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(7000);
  const ls = await pg.$$eval('a', (as) => as.map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 20), a.href]));
  console.log(`\n##### ${n} 메뉴 주소:`, [...new Map(ls.filter(([t, h]) => re.test(h)).map(([t, h]) => [h, t])).entries()].slice(0, 40).map(([h, t]) => `${t}→${h.replace(/^https?:\/\/[^/]+/, '').slice(0, 90)}`).join(' | '));
  await pg.close();
}
await b.close();
