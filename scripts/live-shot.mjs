// live-shot.yml에서 실행: PATHS(쉼표 구분)의 teegoda.com 페이지를 휴대폰 화면(390×844)으로 찍어 shots/에 저장해요.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const paths = (process.env.PATHS || '/').split(',').map((s) => s.trim()).filter(Boolean);
await mkdir('shots', { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const log = [];
for (const [i, p] of paths.entries()) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  const res = await page.goto('https://teegoda.com' + p, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => (errs.push(String(e)), null));
  await page.waitForTimeout(3000);
  const n = String(i + 1).padStart(2, '0');
  await page.screenshot({ path: `shots/${n}.png` });
  await page.screenshot({ path: `shots/${n}-full.png`, fullPage: true }).catch((e) => errs.push('full screenshot: ' + String(e).slice(0, 80)));
  log.push(`${n} ${res ? res.status() : 'ERR'} ${page.url()} | ${await page.title()} | errors: ${errs.length ? errs.join(' / ') : 'none'}`);
  await page.close();
}
await browser.close();
await writeFile('shots/log.txt', log.join('\n') + '\n');
console.log(log.join('\n'));
