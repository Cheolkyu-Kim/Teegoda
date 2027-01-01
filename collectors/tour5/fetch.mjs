// 투어파이브(tour5.co.kr) 필리핀 수집기. 한국 여행사이고 골프 상품마다 날짜·인원별 1인 요금(원) 달력을 공개합니다.
// 달력이 쓰는 값(기간·공휴일·휴장·인원별 요금)이 화면 안에 그대로 있어 화면과 같은 식으로 계산합니다. 예약은 2인부터, 신청 뒤 확정.
// 요금에는 그린피와 숙소↔골프장 왕복 단독 차량이 들어 있고, 캐디·카트는 '포함사항'에 적힌 상품만 포함입니다.
// robots.txt 는 상품 화면을 막지 않고 약관에 수집·복제 금지 조항이 없습니다(2027-01-01 확인).
// 사용법: node collectors/tour5/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, dow, Blocked } from '../agency/common.mjs';

const B = 'https://www.tour5.co.kr', LISTS = { 'Clark-Golf': 'Clark', 'Manila-Golf': 'Manila', 'Cebu-Golf': 'Cebu' };
export function slugsOf(html, cat) {
  const out = new Set();
  for (const m of html.matchAll(/<a [^>]*href="(?:https:\/\/www\.tour5\.co\.kr)?\/([A-Za-z0-9_-]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const t = plain(m[2]);
    if (!/이용일 요금/.test(t) || /대여|패키지/.test(t) || (cat === 'Clark-Golf' && !/-calendar$/.test(m[1]))) continue; // 클락은 같은 골프장의 옛 상품이 겹쳐 달력 상품만
    out.add(m[1]);
  }
  return [...out];
}
const js = (html, k, d) => { const m = html.match(new RegExp(`[,;\\s]${k}=(\\{.*?\\}|\\[.*?\\]|'[^']*'|[\\w.]+)(?=[,;])`, 's')); if (!m) return d; try { return JSON.parse(m[1].replace(/^'|'$/g, '"')); } catch { return d; } };
// '포함사항' 글에서 캐디·카트 포함 여부. 같은 문장에 별도·포함되지 않는다는 말이 있으면 포함이 아닙니다.
export function inclusion(t) {
  const inc = (t.match(/포함\s?사항\s*:?\s*(.{0,420}?)(?:불포함|현장 결제|현장 추가(?!\s?비용은 별도))/) || [])[1] || '', has = (re) => re.test(inc) && !/별도|미포함|포함되지|현장에서|직접 지급/.test((inc.match(new RegExp(`[^.]*(?:${re.source})[^.]*`)) || [''])[0]);
  return { caddie: has(/캐디/), cart: has(/카트/) };
}
const onsite = (t, w) => ((t.slice(Math.max(t.search(/불포함|현장 추가|현장에서/), 0)).match(new RegExp(`(?:^|[\\s·,])${w}(?![가-힣])(?:(?!캐디|컨슈머블)[^페]){0,30}?((?:약 )?[\\d,]{3,}(?:~[\\d,]{3,})?)페소`)) || [])[1] || null);
// 중첩된 값은 괄호를 세어 자릅니다.
function obj(html, k) {
  const i = html.search(new RegExp(`[,;\\s]${k}=[\\[{]`)); if (i < 0) return null;
  const a = html.indexOf('=', i) + 1; let n = 0, q = false;
  for (let p = a; p < html.length && p < a + 60000; p++) { const c = html[p]; if (c === '"' && html[p - 1] !== '\\') q = !q; if (q) continue; if (c === '{' || c === '[') n++; else if (c === '}' || c === ']') { n--; if (!n) { try { return JSON.parse(html.slice(a, p + 1)); } catch { return null; } } } }
  return null;
}
export function courseOf(html, slug, region) {
  const title = plain((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]), prices = obj(html, 'PRICES');
  if (!title || !/18/.test(title) && !/18홀/.test(html) || !prices || !js(html, 'BASE', 0)) return null;
  const pk = obj(html, 'TAGAYTAY_PACKAGE_RATES'), t = plain(html);
  return {
    slug, region, title, name: title.replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/\s*(18[·\s]*(27|홀)|라운딩|\||\/|｜).*$/, '').trim(), id: Number((html.match(/\|\|(\d+)===860/) || [])[1]) || 0,
    base: js(html, 'BASE', 0), prices, periods: obj(html, 'PERIODS') || [], holidays: obj(html, 'HOLIDAYS') || {}, local: obj(html, 'LOCAL_HOLIDAYS') || {}, blocks: obj(html, 'BOOKING_BLOCKS') || {}, days: obj(html, 'AVAILABLE_WEEKDAYS') || [1, 1, 1, 1, 1, 1, 1],
    min: js(html, 'MIN_BOOKING_DATE', ''), diffs: obj(html, 'RATE_DIFFS') || {}, cal: obj(html, 'CBC_CALENDAR'), pack: pk && !Array.isArray(pk) ? pk : null,
    // 회원 동반이 있어야 치는 골프장은 일반 예약이 아니라 뺍니다. 현장에서 페소로 내는 캐디피·카트비는 적힌 글자 그대로 둬요(더하지 않음).
    member: /회원 동반이 필요/.test(t), crew: /기사 수고비/.test(t),
    onsite: { caddie: onsite(t, '캐디피'), cart: onsite(t, '(?:골프)?카트피?') },
    ...inclusion(t),
  };
}
// 화면의 info()·unit() 과 같은 계산. → 1인 요금(원) 또는 0(예약 불가)
export function unit(c, pax, d) {
  let s = 'low', ok = !c.periods.length;
  for (const p of c.periods) if (d >= p.start && d <= p.end) { s = p.season; ok = true; break; }
  const day = dow(d); let hol = Object.hasOwn(c.holidays, d) && !/^\[/.test(c.holidays[d]) || Object.hasOwn(c.holidays, d);
  if (Object.hasOwn(c.local, d)) { hol = true; s = 'high'; }
  const we = hol || day === 0 || day === 6;
  if (!ok || (c.min && d < c.min) || Object.hasOwn(c.blocks, d) || Number(c.days[day]) !== 1) return 0;
  const key = `${s === 'high' ? 'high' : 'low'}_${we ? 'weekend' : 'weekday'}`;
  if (c.pack) return day === (c.id === 860 ? 1 : 2) ? 0 : Number(c.pack[key]?.[pax]) || 0;
  if (c.cal) { const r = c.cal.periods.find((p) => d >= p.start && d <= p.end), g = r ? Number(r.prices[we ? 1 : 0]) || 0 : 0; return g ? g + Math.round((Number(c.cal.vehicle_sale_total) || 0) / pax) : 0; }
  const b = Number(c.prices[pax]) || 0;
  return b ? Math.max(b, b + (Number(c.diffs[`${key}_18`]) || 0)) : 0;
}
export function rowOf(c, d) {
  const pax = [4, 3, 2].find((n) => unit(c, n, d) > 0);
  if (!pax) return null;
  const two = unit(c, 2, d);
  return {
    country: 'PH', courseId: c.slug, courseName: c.name, area: c.region, price: unit(c, pax, d), cur: 'KRW', holes: 18, party: pax, price2: pax > 2 && two ? two : null, minPlayers: two ? 2 : pax, caddie: c.caddie, cart: c.cart, ...(!c.caddie && c.onsite.caddie ? { onsiteCaddie: c.onsite.caddie } : {}), ...(!c.cart && c.onsite.cart ? { onsiteCart: c.onsite.cart } : {}), ...(c.crew ? { crew: true } : {}), transfer: true, reserveUrl: `${B}/${c.slug}`,
  };
}
async function main() {
  const dates = datesArg(), got = [];
  try {
    for (const [cat, region] of Object.entries(LISTS)) for (const slug of slugsOf(await page(`${B}/${cat}`), cat)) {
      const c = courseOf(await page(`${B}/${slug}`), slug, region);
      if (c?.member) { console.log(`회원 동반 골프장이라 뺌: ${slug}`); continue; }
      if (c) { got.push(c); console.log(`${slug} ${c.name} 캐디 ${c.caddie} 카트 ${c.cart}`); } else console.log(`달력 없음: ${slug}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`투어파이브 수집 중단: ${e.message}`); }
  await save('tour5', dates, (d) => got.map((c) => rowOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
