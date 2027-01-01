// 캄보디아 골프딜(cambodiagolfdeal.com) 수집기. 골프장마다 기간·평일/주말·카트(2인 1카트/1인 1카트)별 1인 요금표가 예약 화면 안에 그대로 공개돼 있습니다.
// 화면에 적힌 포함 항목: 'Value Added Tax, 18 holes green fee, single caddy fee, cart fee'. 공휴일은 주말 요금이고, 공휴일 목록도 화면에 있습니다.
// 국적·회원 구분이 없고, 결제 수수료 안내는 없습니다. robots.txt 는 장바구니·관리 화면만 막습니다(2027-01-01 확인).
// 야간 코스(Night)와 닫힌 골프장(status: "closed")은 쓰지 않습니다. 화면의 스크립트는 실행하지 않고 글자로만 읽습니다.
// 사용법: node collectors/cambodiagd/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, dow, Blocked } from '../agency/common.mjs';

const B = 'https://cambodiagolfdeal.com/tee-time-bookings';
const PAGE = {
  phokeethra: 'siem-reap/phokeethra-country-club', booyoung: 'siem-reap/siem-reap-booyoung-country-club', angkor_golf_resort: 'siem-reap/angkor-golf-resort',
  chhunon_lake: 'phnom-penh/chhun-on-golf-resort-lake-course', chhunon_palm: 'phnom-penh/chhun-on-golf-resort-palm-course', garden_city: 'phnom-penh/garden-city-golf-club',
  grand_pp: 'phnom-penh/grand-phnom-penh-golf-club', royal_pp: 'phnom-penh/royal-phnom-penh-golf-club', vattanac_east: 'phnom-penh/vattanac-golf-resort-east-course', vattanac_west: 'phnom-penh/vattanac-golf-resort-west-course',
};
const val = (s, k) => (s.match(new RegExp(`\\b${k}\\s*:\\s*"?([^",}\\n]+)`)) || [])[1]?.trim() || null;
export function listOf(html) {
  const from = html.indexOf('const COURSES = {'), to = html.indexOf('const TRANSFER', from);
  if (from < 0 || to < 0 || !/<strong>Includes:<\/strong> Value Added Tax, 18 holes green fee, single caddy fee/.test(html)) return null;
  const s = html.slice(from + 17, to), heads = [...s.matchAll(/^\s*([a-z_]+): \{\s*$/gm)];
  const courses = heads.map((m, i) => {
    const b = s.slice(m.index, heads[i + 1]?.index ?? s.length);
    return {
      id: m[1], name: val(b, 'name'), city: val(b, 'city'), open: val(b, 'status') === 'open',
      rates: [...b.matchAll(/^\s*\{([^{}]*\bprice:[^{}]*)\}/gm)].map(([, r]) => ({ start: val(r, 'start'), end: val(r, 'end'), buggy: val(r, 'buggy'), day: val(r, 'dayType'), price: Number(val(r, 'price')), window: val(r, 'teeWindow'), tier: val(r, 'tier') })),
    };
  });
  const h = html.slice(to).match(/PUBLIC_HOLIDAYS = new Set\(\[([\s\S]*?)\]\)/);
  return h ? { courses, holidays: new Set([...h[1].matchAll(/"(20\d\d-\d\d-\d\d)"/g)].map((m) => m[1])) } : null;
}
export function rowsOf(l, d) {
  const kind = dow(d) === 0 || dow(d) === 6 || l.holidays.has(d) ? 'weekend' : 'weekday';
  return l.courses.filter((c) => c.open && PAGE[c.id]).flatMap((c) => c.rates.filter((r) => r.tier !== 'Night' && r.start && r.end && d >= r.start && d <= r.end && ['any', kind].includes(r.day) && ['single', 'share'].includes(r.buggy) && r.price > 40).map((r) => {
    const w = (r.window || '').match(/\d\d:\d\d/g) || [];
    return {
      country: 'KH', courseId: c.id.replace(/_/g, ''), courseName: c.name.replace(/\s*—\s*/, ' - '), area: c.city, price: r.price, cur: 'USD', holes: 18, caddie: true, cart: true,
      slot: r.buggy === 'share' ? '2인 1카트' : '1인 1카트', ...(w.length === 2 ? { time: `${w[0]}~${w[1]}` } : {}), reserveUrl: `${B}/${PAGE[c.id]}/`,
    };
  }));
}
async function main() {
  const dates = datesArg(); let l = null;
  try { l = listOf(await page(`${B}/${PAGE.grand_pp}/`)); if (!l) console.log('캄보디아 골프딜: 요금표를 읽지 못함'); } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`캄보디아 골프딜 수집 중단: ${e.message}`); }
  await save('cambodiagd', dates, (d) => (l ? rowsOf(l, d) : []));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
