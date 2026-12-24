// 임시 확인: 티업 공개 골프장 화면에서 가격 옆에 붙은 조건(회원·쿠폰·카드 등) 문구를 봅니다(로그만, 저장 없음).
import { chromium } from 'playwright';
const [id = '99', date = '2026-12-25'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 420, height: 2400 }, locale: 'ko-KR' });
await p.goto(`https://app.teeupnjoy.com/club/${id}?dateFirst=${date}`, { waitUntil: 'networkidle', timeout: 60000 });
await p.waitForTimeout(4000);
const t = await p.evaluate(() => document.body.innerText);
console.log(t.slice(0, 6000));
const ld = await p.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join('\n'));
const m = ld.match(/.{0,300}56175.{0,300}/);
console.log('---- JSON-LD 56175 주변 ----\n', m ? m[0] : '(없음)');
await b.close();
