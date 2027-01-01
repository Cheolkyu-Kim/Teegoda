// 푸켓골프넷(phuketgolf.net, Halo Leisure Products Co., Ltd) 수집기. 푸켓 골프장마다 1인 요금(그린피+캐디피, 카트 필수인 곳은 카트까지)과 유효 기간을 공개합니다.
// 'Golf Only' 요금만 씁니다(차량 포함 묶음은 쓰지 않음). 골프만 예약하면 선결제 없이 푸켓 도착 뒤 현금·카드로 내고, 카드 수수료 안내는 없습니다.
// robots.txt 는 내부 폴더만 막고, 수집·복제 금지 조항이 없습니다(2027-01-01 확인). 유효 기간을 적지 않았거나 지난 골프장은 쓰지 않습니다.
// 사용법: node collectors/phuketgolfnet/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, Blocked, closedOn } from '../agency/common.mjs';

const B = 'https://www.phuketgolf.net';
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const slugsOf = (html) => [...new Set([...html.matchAll(/golf\.php\/([A-Za-z0-9-]+)["']/g)].map((m) => m[1]))];
export function courseOf(html, slug) {
  const t = plain(html), i = t.indexOf(' - Discounted Rates'), s = t.slice(Math.max(0, i)), name = (t.slice(0, Math.max(0, i)).match(/([A-Z][A-Za-z&()' ]{6,70})$/) || [])[1];
  const h = s.match(/Discounted Rates Green Fee \+ Caddy Fee( \+ Golf Cart)? Golf Package .*?4 Golfers ([\d,]{4,6}) THB/), notes = s.slice(s.indexOf(' notes ')), u = notes.match(/valid unt\w+ (\d{1,2})\s*(?:st|nd|rd|th)? ([A-Za-z]+) (20\d\d)/i);
  const m = u ? MON.indexOf(u[2].toLowerCase()) : -1, cart = h?.[1] ? 0 : num((notes.match(/CARTS?\s*:?.{0,120}?(\d{3,4})\s*(?:\/|THB|baht)/i) || [])[1]);
  if (!name || !h || m < 0 || !(num(h[2]) > 1000) || (!h[1] && !(cart >= 300))) return null;
  return { slug, name: name.trim(), price: num(h[2]), cart, until: `${u[3]}-${String(m + 1).padStart(2, '0')}-${u[1].padStart(2, '0')}` };
}
export const rowsOf = (c, d) => d > c.until || closedOn(c.name, d) ? [] : [{
  country: 'TH', courseId: c.slug, courseName: c.name, area: 'Phuket', price: c.price, cur: 'THB', holes: 18, caddie: true, ...(c.cart ? { cartFee: c.cart, cartOptional: true } : { cart: true }), reserveUrl: `${B}/golf.php/${c.slug}`,
}];
async function main() {
  const dates = datesArg(), got = [];
  try {
    for (const s of slugsOf(await page(`${B}/golf-courses.php`))) {
      const c = courseOf(await page(`${B}/golf.php/${s}`), s);
      if (!c) { console.log(`요금표를 읽지 못함: ${s}`); continue; }
      got.push(c); if (c.until < dates[0]) console.log(`유효 기간 지남(${c.until}): ${c.name}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`푸켓골프넷 수집 중단: ${e.message}`); }
  await save('phuketgolfnet', dates, (d) => got.flatMap((c) => rowsOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
