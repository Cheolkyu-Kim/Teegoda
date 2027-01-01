// 스윙치앙마이(swingchiangmai.com) 태국 치앙마이·치앙라이 수집기. 한국인이 운영하는 현지 여행사이고, 골프장 화면마다
// '그린피+캐디피+전동카트 인당 5,000바트 ※ 2026/11/1 ~ 2027/2/28까지 적용되는 가격'처럼 적용 기간이 적힌 1인 요금을 공개합니다.
// 기간이 지났거나 '별도문의'인 곳은 넣지 않습니다. robots.txt 는 허용(content-signal search=yes)입니다(2027-01-01 확인).
// 사용법: node collectors/swingcm/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, Blocked } from '../agency/common.mjs';

const B = 'https://www.swingchiangmai.com';
const SKIP = /golftel|hotel|golfpack|^golf$|tour|booking|news|notice|^faq$|^car$|about|info|^use|safe|payment|members|personal|center/i;
export const slugsOf = (html) => [...new Set([...html.matchAll(/href="https:\/\/www\.swingchiangmai\.com\/([a-z0-9-]+)"/g)].map((m) => m[1]))].filter((x) => !SKIP.test(x));
const day = (s) => s.split('/').map((x) => x.padStart(2, '0')).join('-');
export function courseOf(html, slug) {
  const t = plain(html), m = t.match(/그린피\s*((?:\+\s*[가-힣\s]+?)*)\s*인당\s*([\d,]+)\s*바\s*트\s*※\s*(\d{4}\/\d{1,2}\/\d{1,2})\s*~\s*(\d{4}\/\d{1,2}\/\d{1,2})\s*까지/);
  if (!m) return null;
  const name = t.slice(0, m.index).replace(/\(SHA[^)]*\)\s*$/, '').split(/즐기세요|menu items\./).pop().trim() || null, inc = (t.match(/포함사항\s*:(.*?)불포함/) || [])[1] || '';
  return {
    slug, name, price: num(m[2]), from: day(m[3]), to: day(m[4]), caddie: /캐디피/.test(m[1]) && /캐디피/.test(inc), cart: /카트/.test(m[1]) && /카트/.test(inc), holes: /18홀/.test(inc) ? 18 : null, meal: /중식|조식|식사/.test(inc),
    area: /치앙라이/.test((t.match(/위치\s*:\s*(\S+)/) || [])[1] || '') ? 'Chiang Rai' : 'Chiang Mai',
  };
}
export const rowOf = (c, d) => (c?.holes === 18 && c.name && c.price > 0 && d >= c.from && d <= c.to ? {
  country: 'TH', courseId: c.slug, courseName: c.name, area: c.area, price: c.price, cur: 'THB', holes: 18, caddie: c.caddie, cart: c.cart, ...(c.meal ? { meal: true } : {}), reserveUrl: `${B}/${c.slug}`,
} : null);
async function main() {
  const dates = datesArg(), list = [];
  try {
    for (const slug of slugsOf(await page(`${B}/golf`))) {
      const c = courseOf(await page(`${B}/${slug}`), slug);
      if (c) { list.push(c); console.log(`${slug} ${c.name} ${c.price}바트 ${c.from}~${c.to}${c.caddie && c.cart ? '' : ' 캐디·카트 확인 필요'}`); }
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`스윙치앙마이 수집 중단: ${e.message}`); }
  await save('swingcm', dates, (d) => list.map((c) => rowOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
