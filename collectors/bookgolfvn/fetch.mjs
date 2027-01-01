// 북골프 베트남(bookgolf.vn, 현지 예약 대행) 수집기. 해외 손님용 영어 사이트로, 골프장마다 예약 창에서 날짜를 고르면 그날의 1인 요금을 보여 줍니다.
// 예약 창이 쓰는 값(평일·금요일·주말·특정일·시간대별 금액)이 화면 안에 그대로 있어 같은 규칙(single-golf.js)으로 날짜별 금액을 구합니다.
// 포함: 'Green fee 18 holes, Caddy fee, Shared golf cart'. 카드로 내면 3% 수수료(예약 창 'Credit / Debit Card (3% fee)'), 계좌이체는 없음 → 만들 때 3%를 더합니다.
// 국적·회원 구분 표시 없음. robots.txt 는 관리 화면만 막고, 누리집에 수집·복제 금지 조항이 없습니다(2027-01-01 확인).
// 사용법: node collectors/bookgolfvn/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, unesc, num, dow, Blocked } from '../agency/common.mjs';

const B = 'https://bookgolf.vn';
const HOLIDAY = /-(01-01|04-30|05-01|09-02)$|^2027-02-0[4-9]$|^2027-02-1[01]$/; // 설 연휴·공휴일은 특정일 금액이 올라온 날만 씁니다
export const slugsOf = (html) => [...new Set([...html.matchAll(/bookgolf\.vn\/golf-courses\/([a-z0-9%-]+)\//g)].map((m) => m[1]))].filter((s) => !['page', 'feed'].includes(s));
export const pagesOf = (html) => Math.max(1, ...[...html.matchAll(/golf-courses\/page\/(\d+)/g)].map((m) => Number(m[1])));
export function courseOf(html, slug) {
  const w = (html.match(/<div class="golf-booking-widget"[^>]*>/) || [])[0];
  if (!w) return null;
  const at = (k) => unesc((w.match(new RegExp(` data-${k}="([^"]*)"`)) || [])[1] || ''), js = (k) => { try { const v = JSON.parse(at(k) || '{}'); return v && !Array.isArray(v) ? v : {}; } catch { return null; } };
  const c = {
    slug, name: at('course-title').replace(/\s*\|\s*/g, ' - ').trim(), cur: at('currency-label'), desc: plain((html.match(/data-role="summary-features"[^>]*>([^<]*)</) || [])[1]), position: plain((html.match(/Position<\/[a-z]+>\s*<[^>]+>([^<]{3,120})</) || [])[1]),
    wd: num(at('weekday-base-price')), fri: num(at('friday-base-price')) || num(at('weekday-base-price')), we: num(at('weekend-base-price')), day: js('date-prices'), daySlot: js('date-slot-prices'), slot: { wd: js('weekday-slot-prices'), fri: js('friday-slot-prices'), we: js('weekend-slot-prices') },
  };
  return c.name && c.cur === 'VND' && /18 holes/i.test(c.desc) && c.day && c.daySlot && Object.values(c.slot).every(Boolean) ? c : null;
}
const OK = (v) => v >= 800000 && v <= 15000000; // 30만 동처럼 0이 빠진 것으로 보이는 금액은 쓰지 않습니다
export function rowOf(c, d) {
  const k = dow(d) === 0 || dow(d) === 6 ? 'we' : dow(d) === 5 ? 'fri' : 'wd';
  // 시간대마다 금액이 다르면 어느 시간 요금인지 말할 수 없어 그날은 뺍니다.
  if (Object.keys(c.slot[k]).length || Object.keys(c.daySlot).some((x) => x.startsWith(d)) || (HOLIDAY.test(d) && !c.day[d])) return null;
  const price = num(c.day[d]) || c[k];
  if (!OK(price) || (k === 'we' ? OK(c.wd) && price < c.wd : false)) return null;
  return {
    country: 'VN', courseId: c.slug, courseName: c.name, region: c.position || null, price, cur: 'VND', holes: 18, caddie: /cadd(y|ie) fee/i.test(c.desc), cart: /golf cart|buggy/i.test(c.desc), includes: c.desc, reserveUrl: `${B}/golf-courses/${c.slug}/`,
  };
}
async function main() {
  const dates = datesArg(), got = [];
  try {
    const first = await page(`${B}/golf-courses/`), slugs = slugsOf(first);
    for (let p = 2; p <= Math.min(pagesOf(first), 20); p++) slugs.push(...slugsOf(await page(`${B}/golf-courses/page/${p}/`)));
    for (const s of new Set(slugs)) {
      const c = courseOf(await page(`${B}/golf-courses/${s}/`), s);
      if (c) { got.push(c); if (!OK(c.wd) || !OK(c.we)) console.log(`금액이 이상해 뺌: ${c.name} 평일 ${c.wd} 주말 ${c.we}`); } else console.log(`예약 창을 읽지 못함: ${s}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`북골프 베트남 수집 중단: ${e.message}`); }
  await save('bookgolfvn', dates, (d) => got.map((c) => rowOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
