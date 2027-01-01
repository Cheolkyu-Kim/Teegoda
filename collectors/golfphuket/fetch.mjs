// 골프푸켓(golfphuket.com, Phuket Golf Holidays Co., Ltd) 수집기. 푸켓 9개 골프장의 2026/2027 시즌 1인 요금표(그린피 + 캐디피 + 카트비)를 한 화면에 공개합니다.
// 화면 안내: 'Rates quoted are per person in Thai Baht', 'No Booking or Credit Card Fees'. 주중·주말 구분이 없습니다. 차량 포함 요금은 쓰지 않습니다.
// robots.txt 전체 허용, 수집·복제 금지 조항 없음(2027-01-01 확인). 시즌(11월~이듬해 10월)이 지난 표는 쓰지 않습니다.
// 사용법: node collectors/golfphuket/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, Blocked, closedOn } from '../agency/common.mjs';

const URL = 'https://www.golfphuket.com/phuket-green-fees';
const ROW = /([A-Z][A-Za-z&() ]{6,70}?)\s+([\d,]{4,7})\s*\+\s*(\d{3})\s*(?:\+\s*([\d,]{3,5})\s*)?=\s*฿\s*([\d,]{4,7})\s*(Compulsory|Optional) Golf Cart(?:\s*\+\s*฿\s*([\d,]{3,5}))?/g;
export function tableOf(html) {
  const t = plain(html), season = t.match(/Green Fees & Golf Packages (20\d\d)\/(20\d\d)/), from = t.indexOf('Green Fee + Caddy Fee + Golf Cart');
  if (!season || from < 0) return null;
  const rows = [...t.slice(from).matchAll(ROW)].map(([, n, green, caddie, cart, sum, kind, opt]) => {
    const name = n.replace(/^.*\b(?:Golfers?|Cart|Transfers)\s+(?=[A-Z])/, '').trim(), r = { name, green: num(green), caddie: num(caddie), cart: num(cart || opt), optional: kind === 'Optional', sum: num(sum) };
    return r.green + r.caddie + (r.optional ? 0 : r.cart) === r.sum && r.cart > 0 ? r : null; // 합계가 안 맞는 줄은 버립니다
  }).filter(Boolean);
  return { start: `${season[1]}-11-01`, end: `${season[2]}-10-31`, rows };
}
export const rowsOf = (t, d) => !t || d < t.start || d > t.end ? [] : t.rows.filter((r) => !closedOn(r.name, d)).map((r) => ({
  country: 'TH', courseId: r.name.toLowerCase().replace(/[^a-z0-9]+/g, ''), courseName: r.name, area: 'Phuket', price: r.green, cur: 'THB', holes: 18, caddieFee: r.caddie, cartFee: r.cart, ...(r.optional ? { cartOptional: true } : {}), reserveUrl: URL,
}));
async function main() {
  const dates = datesArg(); let t = null;
  try { t = tableOf(await page(URL)); } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`골프푸켓 수집 중단: ${e.message}`); }
  await save('golfphuket', dates, (d) => rowsOf(t, d));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
