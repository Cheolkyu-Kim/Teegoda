// 예약처 공개 화면(로그인 없이)에서 세금·VAT 안내와 결제 요약을 읽어 로그로만 남깁니다. 결제 정보 입력·예약 확정은 하지 않아요.
import { chromium } from 'playwright';
const TAX = /(세금|부가세|부가가치세|VAT|Vat|vat|\btax(?:es)?\b|Tax(?:es)?|TAX|봉사료|service charge|Service Charge|Service charge|thuế|Thuế|含税|税费|税金|税込|税別|消費税|利用税|服务费|增值税|SST|GST|nett|Nett|net rate|Total|TOTAL|합계|총액|결제 금액|Processing|Booking fee)/;
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison) Chrome/120' });
const p = await ctx.newPage();
const net = [];
p.on('response', async (r) => { const u0 = r.url(); if (/public\/pricing\/golfcourse|GET_GOLF_COURSE_DETAIL|popupHotdeal|basket|client-details/.test(u0) && !/\.(js|css)/.test(u0)) { try { const t = await r.text(); const hits = [...new Set([...t.matchAll(/.{0,120}(tax|Tax|TAX|vat|VAT|Vat|税|thuế|Thuế|service_charge|serviceCharge|fee|Fee).{0,120}/g)].map((m) => m[0]))].slice(0, 12); console.log(`\n@@ BODY ${u0.slice(0, 120)} (${t.length}B)\n` + (hits.length ? hits.map((h) => '   ' + h).join('\n') : '   (세금·수수료 단어 없음) ' + t.slice(0, 600))); } catch {} } const u = r.url(); if (/basket|cart|checkout|price|pricing|popup|summary|order/i.test(u) && !/\.(js|css|png|jpg|svg|woff)/.test(u)) net.push(`${r.status()} ${r.request().method()} ${u.slice(0, 160)}`); });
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

// 1) 골프세이버스: 골프장 화면 → 'Select Green Fees' → 상품 담기 → 장바구니 → 고객 정보(결제 요약). 이름·카드는 넣지 않아요.
const btns = async (tag) => console.log(`  [${tag} buttons] ` + (await p.evaluate(() => [...document.querySelectorAll('button,a.btn,[role=button],input[type=submit]')].map((e) => (e.innerText || e.value || '').trim().replace(/\s+/g, ' ')).filter((t) => t && t.length < 40)).catch(() => [])).slice(0, 40).join(' | '));
await go(`https://www.golfsavers.com/thailand/bangkok-golf-courses/nikanti-golf-club?date=${d}`, 'GS course');
await btns('GS course');
for (const re of [/Select Green Fees/i, /^(Select|Book|Add)/i, /(Add to (cart|basket)|Book now|Continue|Next|Checkout|Proceed)/i, /(Checkout|Proceed|Continue|Next)/i]) {
  if (await clickText(re, `GS click ${re}`)) await btns('GS');
}
await go('https://www.golfsavers.com/basket', 'GS basket');
await btns('GS basket');
await go('https://www.golfsavers.com/client-details', 'GS client-details');
// 2) 골프부킹: 가격표 화면 → 티타임 누르면 뜨는 요금 창
await go(`https://golfbooking.com.vn/bang-gia-vinpearl-golf-phu-quoc-sf65?datetime=${d}`, 'GK list');
try { await p.locator('[onclick*="orderHotdeal"]').first().click({ timeout: 8000 }); await p.waitForTimeout(6000); await dump('GK popup'); } catch (e) { console.log('GK popup: 못 엶 ' + e.message.slice(0, 120)); }
await clickText(/(Đặt|Book|Tiếp tục|Continue|Thanh toán|Checkout)/i, 'GK next');
// 3) 바이골프: 태국 골프장 상품 설명
await go(`https://www.baigolf.com/course.php?id=77374&date=${d}`, 'BG course ko');
await go(`https://www.baigolf.com/course.php?id=77374&date=${d}&lan=zh_cn`, 'BG course zh');
try { const cd = await p.evaluate(() => { const f = (o, k = 0) => { if (!o || k > 4) return null; for (const v of Object.values(o)) { if (v && typeof v === 'object' && v.combo_list) return v; } return null; }; const el = document.querySelector('#app') || document.body; const vm = el.__vue__ || el.__vue_app__; return JSON.stringify(vm && (vm.courseData || (vm.$data && vm.$data.courseData) || f(vm.$data)) || null).slice(0, 4000); }); console.log('BG courseData', cd); } catch (e) { console.log('BG courseData ERR', e.message.slice(0, 120)); }
// 4) 라쿠텐 GORA 해외: 플랜 화면
await go('https://gora.golf.rakuten.co.jp/oversea/', 'GORA oversea top');
// 5) 골프T: 골프장 화면 → 예약하기
await go('https://golft.co.kr/th/course/26', 'GT course');
await clickText(/(예약하기|예약|결제)/, 'GT reserve');
console.log('\nNET\n' + [...new Set(net)].slice(0, 60).join('\n'));
await b.close();
