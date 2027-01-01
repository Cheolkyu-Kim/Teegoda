// 푸켓골프레저(phuketgolfleisure.com, Phuket Golf Leisure Co., Ltd) 수집기. 푸켓 골프장마다 1인 요금(그린피+캐디피, 카트 필수인 곳은 카트까지)과 유효 기간을 공개합니다.
// 화면 안내: 'Net rates are inclusive of 7% VAT, Government tax, and no credit card fees', 'valid until 31 March 2027'. 유효 기간이 지난 표는 쓰지 않습니다(갱신되면 자동으로 들어옵니다).
// robots.txt 전체 허용, 수집·복제 금지 조항 없음(2027-01-01 확인). 차량 포함 요금은 쓰지 않습니다.
// 사용법: node collectors/phuketleisure/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, Blocked, closedOn } from '../agency/common.mjs';

const B = 'https://www.phuketgolfleisure.com';
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// 숙박 묶음 상품(며칠 몇 박)은 주소에 day/night 가 들어 있어 뺍니다.
export const slugsOf = (html) => [...new Set([...html.matchAll(/phuketgolfleisure\.com\/tour\/([a-z0-9-]+)\//g)].map((m) => m[1]))].filter((s) => !/\bdays?\b|\bnights?\b|rounds?/.test(s.replace(/-/g, ' ')));
export function courseOf(html, slug) {
  const t = plain(html), name = plain((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).split(/ [-|–] /)[0];
  const until = t.match(/valid (?:to )?(?:until|till|to) (\d{1,2})\s*(?:st|nd|rd|th)? ([A-Za-z]+) (20\d\d)/), head = t.match(/Green Fee \+ Caddy Fee \+ (Compulsory|Optional) Golf Cart\s.*?4 Golfers\s+([\d,]{4,6})\s*(?:THB)?\s*(?:\+\s*([\d,]{3,5})\s*THB Cart)?/);
  const m = until ? MON.indexOf(until[2].toLowerCase()) : -1, price = num(head?.[2]), cart = num(head?.[3]);
  if (!name || m < 0 || !(price > 1000) || (head[1] === 'Optional') !== cart > 0) return null;
  return { slug, name, price, cart, until: `${until[3]}-${String(m + 1).padStart(2, '0')}-${until[1].padStart(2, '0')}` };
}
export const rowsOf = (c, d) => d > c.until || closedOn(c.name, d) ? [] : [{
  country: 'TH', courseId: c.slug, courseName: c.name, area: 'Phuket', price: c.price, cur: 'THB', holes: 18, caddie: true, ...(c.cart ? { cartFee: c.cart, cartOptional: true } : { cart: true }), reserveUrl: `${B}/tour/${c.slug}/`,
}];
async function main() {
  const dates = datesArg(), got = [];
  try {
    for (const s of slugsOf(await page(`${B}/`))) {
      const c = courseOf(await page(`${B}/tour/${s}/`), s);
      if (!c) { console.log(`요금표를 읽지 못함: ${s}`); continue; }
      got.push(c); if (c.until < dates[0]) console.log(`유효 기간 지남(${c.until}): ${c.name}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`푸켓골프레저 수집 중단: ${e.message}`); }
  await save('phuketleisure', dates, (d) => got.flatMap((c) => rowsOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
