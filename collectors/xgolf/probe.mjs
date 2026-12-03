// 엑스골프 로그인 시험과 부킹 화면 구조 확인. 로그에는 폼 이름·링크 주소 형태·개수만 남기고, 개인 정보나 아이디는 찍지 않습니다.
// 예약·글쓰기는 하지 않습니다. 비밀값: XGOLF_ID, XGOLF_PW
import { chromium } from 'playwright';
const BASE = 'https://www.xgolf.com';
const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'ko-KR' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r0 = await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
const bodyText = async () => (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
console.log('첫 화면:', r0?.status(), page.url(), '| 제목:', await page.title(), '| a', (await page.$$('a')).length, 'iframe', (await page.$$('iframe')).length);
console.log('본문 앞부분:', (await bodyText()).slice(0, 300));
for (const f of page.frames()) console.log('frame:', f.url());
const loginLinks = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')).filter((h) => /login/i.test(h)))].slice(0, 5));
console.log('로그인 링크 후보:', loginLinks);
const bookLinks = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')).filter((h) => /book|tee|reserv|deal|golf_info/i.test(h)))].slice(0, 25));
console.log('부킹 관련 링크:', bookLinks);
const loginUrl = new URL(loginLinks[0] || '/login/login.asp', BASE).href;
await sleep(2000);
const r1 = await page.goto(loginUrl, { waitUntil: 'networkidle', timeout: 60000 });
console.log('로그인 응답:', r1?.status(), '| 제목:', await page.title(), '| 본문:', (await bodyText()).slice(0, 200));
console.log('로그인 화면:', page.url().replace(/\?.*/, ''));
const forms = await page.$$eval('form', (fs) => fs.map((f) => ({ name: f.name || f.id, action: f.getAttribute('action'), inputs: [...f.querySelectorAll('input,button')].map((i) => `${i.tagName.toLowerCase()}:${i.type}:${i.name || i.id}`) })));
console.log('폼:', JSON.stringify(forms));
if (!process.env.XGOLF_ID || !process.env.XGOLF_PW) { console.log('비밀값 없음 - 로그인 시험 생략'); await browser.close(); process.exit(0); }
const idSel = await page.$('input[type=text][name*=id i], input[name*=id i]:not([type=hidden]), input[type=email]');
const pwSel = await page.$('input[type=password]');
if (!idSel || !pwSel) { console.log('아이디/비밀번호 칸을 찾지 못함'); await browser.close(); process.exit(0); }
await idSel.fill(process.env.XGOLF_ID);
await pwSel.fill(process.env.XGOLF_PW);
await sleep(800);
await Promise.all([page.waitForLoadState('domcontentloaded').catch(() => {}), pwSel.press('Enter')]);
await sleep(4000);
const html = await page.content();
const ok = /로그아웃|logout/i.test(html);
console.log('로그인 결과:', ok ? '성공(로그아웃 링크 보임)' : '실패 또는 확인 불가', '· 현재 주소:', page.url().replace(/\?.*/, ''));
if (ok) {
  const links = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')).filter((h) => /book|tee|reserv|deal/i.test(h)).map((h) => h.replace(/\?.*/, '')))].slice(0, 30));
  console.log('로그인 후 부킹 링크:', links);
}
await browser.close();
