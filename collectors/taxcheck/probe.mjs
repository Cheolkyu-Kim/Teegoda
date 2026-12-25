// 예약처 공개 화면(로그인 없이)에서 세금·VAT 안내와 결제 요약을 읽어 로그로만 남깁니다. 결제 정보 입력·예약 확정은 하지 않아요.
import { chromium } from 'playwright';
const TAX = /(세금|부가세|부가가치세|VAT|Vat|vat|\btax(?:es)?\b|Tax(?:es)?|TAX|봉사료|service charge|Service Charge|Service charge|thuế|Thuế|含税|税费|税金|税込|税別|消費税|利用税|服务费|增值税|SST|GST|nett|Nett|net rate|Total|TOTAL|합계|총액|결제 금액|Processing|Booking fee)/;
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison) Chrome/120' });
const p = await ctx.newPage();
const net = [];
p.on('response', (r) => { const u = r.url(); if (/basket|cart|checkout|price|pricing|popup|summary|order/i.test(u) && !/\.(js|css|png|jpg|svg|woff)/.test(u)) net.push(`${r.status()} ${r.request().method()} ${u.slice(0, 160)}`); });
const dump = async (label) => {
  const t = await p.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
  const lines = [...new Set(t.split(/\n+/).map((s) => s.trim()).filter((s) => s && s.length < 300 && /(세금|부가세|VAT|vat|Vat|tax|Tax|TAX|봉사료|service charge|thuế|Thuế|含税|税|服务费|SST|GST|nett|Nett|Total|TOTAL|합계|총|결제|Processing|fee|Fee|bao gồm|Bao gồm|included|Included|inclusive)/.test(s)))].slice(0, 40);
  console.log(`\n### ${label} | ${p.url().slice(0, 150)}`);
  lines.forEach((l) => console.log('  ' + l));
};
const go = async (u, label) => { try { await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(6000); await dump(label); } catch (e) { console.log(`### ${label} ERR ${e.message.slice(0, 200)}`); } };
const clickText = async (re, label) => {
  const el = p.getByRole('button', { name: re }).or(p.getByRole('link', { name: re })).first();
  try { await el.click({ timeout: 8000 }); await p.waitForTimeout(6000); await dump(label); return true; } catch (e) { console.log(`### ${label}: 버튼 없음 (${re})`); return false; }
};
const d = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);

// 1) 골프세이버스: 골프장 화면 → 예약 담기 → 장바구니 → 고객 정보(결제 요약). 이름·카드는 넣지 않아요.
await go(`https://www.golfsavers.com/thailand/bangkok-golf-courses/nikanti-golf-club?date=${d}`, 'GS course');
if (await clickText(/^(Book( Now)?|Select|Add to (cart|basket)|예약)/i, 'GS after book')) {
  await clickText(/(Add to (cart|basket)|Continue|Next|Checkout|Proceed)/i, 'GS step2');
  await go('https://www.golfsavers.com/basket', 'GS basket');
  await go('https://www.golfsavers.com/client-details', 'GS client-details');
}
// 2) 골프부킹: 가격표 화면 → 티타임 누르면 뜨는 요금 창
await go(`https://golfbooking.com.vn/bang-gia-vinpearl-golf-phu-quoc-sf65?datetime=${d}`, 'GK list');
try { await p.locator('[onclick*="orderHotdeal"]').first().click({ timeout: 8000 }); await p.waitForTimeout(6000); await dump('GK popup'); } catch (e) { console.log('GK popup: 못 엶 ' + e.message.slice(0, 120)); }
await clickText(/(Đặt|Book|Tiếp tục|Continue|Thanh toán|Checkout)/i, 'GK next');
// 3) 바이골프: 태국 골프장 상품 설명
await go(`https://www.baigolf.com/course.php?id=77374&date=${d}`, 'BG course ko');
await go(`https://www.baigolf.com/course.php?id=77374&date=${d}&lan=zh_cn`, 'BG course zh');
try { const cd = await p.evaluate(() => { const f = (o, k = 0) => { if (!o || k > 4) return null; for (const v of Object.values(o)) { if (v && typeof v === 'object' && v.combo_list) return v; } return null; }; const el = document.querySelector('#app') || document.body; const vm = el.__vue__ || el.__vue_app__; return JSON.stringify(vm && (vm.courseData || (vm.$data && vm.$data.courseData) || f(vm.$data)) || null).slice(0, 4000); }); console.log('BG courseData', cd); } catch (e) { console.log('BG courseData ERR', e.message.slice(0, 120)); }
// 4) 라쿠텐 GORA 해외: 플랜 화면
await go('https://booking.gora.golf.rakuten.co.jp/req/slct_kind/plan_id/38684508/date/20261230', 'GORA overseas plan');
// 5) 골프T: 골프장 화면 → 예약하기
await go('https://golft.co.kr/th/course/26', 'GT course');
await clickText(/(예약하기|예약|결제)/, 'GT reserve');
console.log('\nNET\n' + [...new Set(net)].slice(0, 60).join('\n'));
await b.close();
