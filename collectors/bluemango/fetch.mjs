// 블루망고투어(bluemango.kr) 태국 수집기. 한국인용 예약 대행이고 골프장마다 적용 기간이 적힌 요금표(홀 수 × 주중·주말 × 오전·오후 그린피, 캐디피, 카트피)를 공개합니다.
// 18홀 줄만 씁니다. 캐디피는 필수, 카트는 '의무사용 아님'이라 적힌 곳은 선택이에요. 태국 공휴일은 주말 요금. 예약 신청 뒤 가능 여부를 확인하고 결제합니다.
// robots.txt 는 상품 화면(item.php·items.php)을 막지 않고, 약관의 금지는 회사에 지적재산권이 있는 글·사진의 영리 복제예요(2027-01-01 확인). 글·사진은 가져오지 않습니다.
// 사용법: node collectors/bluemango/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, isWeekend, Blocked } from '../agency/common.mjs';

const B = 'https://bluemango.kr';
const AREA = { b14: 'Bangkok', b8: 'Pattaya', b968: 'Chiang Mai', b971: 'Koh Samui' };
export const listOf = (html) => [...html.matchAll(/<a href="https:\/\/bluemango\.kr\/item\.php\?id=(TC\d+)">\s*<li>([\s\S]*?)<\/li>/g)].map((m) => ({ id: m[1], name: plain((m[2].match(/<strong>([\s\S]*?)<\/strong>/) || [])[1]) })).filter((x) => x.name);
export const areasOf = (html) => [...new Map([...(html.match(/<ol id="items_mid_tab">[\s\S]*?<\/ol>/)?.[0] || '').matchAll(/items\.php\?ca=(b\d+)"[^>]*><li>([^<]+)</g)].map((m) => [m[1], m[2].trim()])).entries()];
const baht = (s) => num((s.match(/\(\s*([\d,]+)\s*바트\)/) || [])[1]);
const wonOf = (s) => num((s.match(/([\d,]+)\s*원/) || [])[1]);
// 표 하나를 rowspan·colspan 을 펼쳐 칸으로 만듭니다.
function grid(table) {
  const g = [];
  [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].forEach((tr, y) => {
    g[y] ||= []; let x = 0;
    for (const c of tr[1].matchAll(/<t[hd]([^>]*)>([\s\S]*?)<\/t[hd]>/g)) {
      while (g[y][x] != null) x++;
      const rs = Number((c[1].match(/rowspan="(\d+)"/) || [])[1]) || 1, cs = Number((c[1].match(/colspan="(\d+)"/) || [])[1]) || 1, t = plain(c[2].replace(/<!--[\s\S]*?-->/g, ''));
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) (g[y + i] ||= [])[x + j] = t;
      x += cs;
    }
  });
  return g;
}
export function courseOf(html, c) {
  const t = plain(html), out = { ...c, rates: [], caddie: 0, cart: 0, caddieWon: 0, cartWon: 0 };
  // 표 제목 안에 안내 표가 또 들어 있는 골프장(니칸티 등)이 있어 제목은 글자만 남긴 뒤 요금표를 찾습니다
  html = html.replace(/<caption[\s\S]*?<\/caption>/g, (x) => `<caption>${plain(x)}</caption>`);
  for (const m of html.matchAll(/<table[^>]*busanweb_items_cost_list[\s\S]*?<\/table>/g)) {
    // '2인 예약 요금'·'3인 예약 요금'처럼 인원별 표가 따로 있는 골프장(아마타 스프링)이 있어 표 제목의 인원을 함께 읽어요
    const party = Number((plain((m[0].match(/<caption[\s\S]*?<\/caption>/) || [''])[0]).replace(/\u200b/g, '').match(/(\d)\s*인\s*예약\s*요금/) || [])[1]) || null;
    const g = grid(m[0].replace(/<caption[\s\S]*?<\/caption>/g, '')), head = g[0] || [], iCad = head.indexOf('캐디피'), iCart = head.indexOf('카트피');
    const cols = head.map((h, i) => [i, h.match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/)]).filter(([, p]) => p);
    for (const r of g.slice(1)) {
      if (!/^18\s*홀/.test(r[0] || '') || !/^(주중|주말)$/.test(r[1] || '')) continue;
      for (const [i, p] of cols) { const v = baht(r[i] || ''); if (v > 0) out.rates.push({ from: p[1], to: p[2], we: r[1] === '주말', slot: r[2], price: v, won: wonOf(r[i]), party }); }
      out.caddie ||= iCad > 0 ? baht(r[iCad] || '') : 0; out.cart ||= iCart > 0 ? baht(r[iCart] || '') : 0;
      out.caddieWon ||= iCad > 0 ? wonOf(r[iCad] || '') : 0; out.cartWon ||= iCart > 0 ? wonOf(r[iCart] || '') : 0;
      if (iCad > 0 && /포함/.test(r[iCad] || '')) out.caddieIncl = true; if (iCart > 0 && /포함/.test(r[iCart] || '')) out.cartIncl = true;
    }
  }
  const k = (t.match(/전동카트\s*(의무사용 아님|의무사용|의무 사용|사용 의무)/) || [])[1] || '';
  out.cartOptional = /아님/.test(k); out.pending = /내년 요금은[^)]{0,20}공지 예정/.test(t); // 새해 요금이 아직이라고 적힌 곳은 쓰지 않아요
  out.night = /야간/.test(c.name); out.noWeekendMorning = /주말[^.]{0,20}오전\s*(불가|예약 불가)/.test(c.name);
  return out;
}
export function rowsOf(c, d) {
  if (!c?.rates.length || c.night || c.pending) return []; // 야간 상품은 낮 요금과 섞이지 않게 뺍니다
  // 예약 화면의 총 금액은 이 회사 환율로 바꾼 원화예요(2027-01-02 확인: 1바트 41.03원, 시장 환율보다 약 5% 높음). 실제 낼 금액을 쓰려고 원화가 모두 적힌 곳은 원화로 담습니다.
  const krw = c.rates.every((x) => x.won > 0) && (c.caddieIncl || !c.caddie || c.caddieWon > 0) && (c.cartIncl || !c.cart || c.cartWon > 0), amt = (x) => (krw ? x.won : x.price);
  const we = isWeekend('TH', d), cad = c.caddieIncl ? 0 : krw ? c.caddieWon : c.caddie, kart = c.cartIncl ? 0 : krw ? c.cartWon : c.cart, out = [];
  for (const r of c.rates.filter((x) => x.we === we && d >= x.from && d <= x.to)) {
    if (we && c.noWeekendMorning && r.slot === '오전') continue;
    const pair = r.party === 2 && c.rates.find((x) => x.party === 3 && x.we === we && x.slot === r.slot && d >= x.from && d <= x.to);
    if (pair) continue; // 2인 금액은 3인 줄의 안내(price2)로 보여 줍니다
    const two = r.party === 3 && c.rates.find((x) => x.party === 2 && x.we === we && x.slot === r.slot && d >= x.from && d <= x.to);
    if (out.some((x) => x.price === amt(r))) { out.find((x) => x.price === amt(r)).slot = null; continue; } // 오전·오후 같은 금액이면 한 줄
    out.push({
      country: 'TH', courseId: c.id, courseName: c.name, area: c.area, price: amt(r), cur: krw ? 'KRW' : 'THB', holes: 18, slot: r.slot, caddieFee: cad || null, caddie: !!c.caddieIncl, cartFee: kart || null, cart: !!c.cartIncl, cartOptional: c.cartOptional, ...(r.party > 1 ? { party: r.party, minPlayers: r.party } : {}), ...(two ? { price2: amt(two) } : {}),
      reserveUrl: `${B}/item.php?id=${c.id}`,
    });
  }
  return out;
}
async function main() {
  const dates = datesArg(), got = [];
  try {
    const all = await page(`${B}/items.php?ca=a6`), list = new Map(listOf(all).map((x) => [x.id, { ...x, area: null }]));
    for (const [ca, ko] of areasOf(all)) for (const x of listOf(await page(`${B}/items.php?ca=${ca}`))) list.set(x.id, { ...x, area: AREA[ca] || ko });
    console.log(`골프장 ${list.size}곳`);
    for (const c of list.values()) {
      const r = courseOf(await page(`${B}/item.php?id=${c.id}`), c);
      got.push(r); if (!r.rates.length) console.log(`요금표 없음(별도문의): ${c.name}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`블루망고 수집 중단: ${e.message}`); }
  await save('bluemango', dates, (d) => got.flatMap((c) => rowsOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
