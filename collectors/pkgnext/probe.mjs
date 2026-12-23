// 1회 점검(로그만) 4: 참좋은여행 골프 목록 데이터 필드, 상품 주소 후보.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1800 } });
const pg = await ctx.newPage(); await pg.goto('https://www.verygoodtour.com/Product/PackageList?menuCode=120020102', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(3000);
const get = (mc, p) => pg.evaluate(async ([mc, p]) => (await fetch(`/Product/GetPackageList?pageIndex=${p}&pageSize=50`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' }, body: `keyword=&menuCode=${mc}&regionCode=&orderby=1&CfmYN=&depdate=&weekday=&day=&price=` })).json(), [mc, p]);
const j = await get('120020102', 1);
console.log('최상위 키', Object.keys(j).join(','));
const x = j.packageList[0]; console.log('상품 키', Object.keys(x).join(',')); console.log('첫 상품', JSON.stringify(x).slice(0, 2500));
let tot = 0; for (const mc of ['120020101', '120020102', '120020103', '120020104', '120020105', '120020106', '120020107', '120020109', '120020113']) { const r = await get(mc, 1); const L = r.packageList || []; tot += L.length; console.log(mc, L.length, '개 |', L.slice(0, 3).map((y) => JSON.stringify(Object.fromEntries(Object.entries(y).filter(([k, v]) => /name|Name|price|Price|code|Code|day|Day/.test(k) && typeof v !== 'object')))).join(' ## ').slice(0, 700)); }
console.log('합계', tot);
// 대표 상품 화면
const html = await pg.content(); console.log('startDayChange 함수', (html.match(/function startDayChange[\s\S]{0,600}/) || [''])[0].replace(/\s+/g, ' '));
const js = await pg.evaluate(() => typeof startDayChange === 'function' ? startDayChange.toString().slice(0, 800) : 'none'); console.log('startDayChange 본문', js.replace(/\s+/g, ' '));
await b.close();
