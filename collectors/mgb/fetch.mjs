// 말레이시아 골프부킹(malaysiagolfbooking.com) 수집기. 일본 여행사(Wendy Tour)가 운영하는 예약 대행이고 말레이시아(일부 필리핀) 골프장마다
// 인원별 평일·주말 1인 예약 요금표(엔화)를 공개합니다. 화면 안내: '표의 금액이 1인 예약 요금이며 따로 견적이 필요 없습니다',
// 포함: 플레이 비용·카트·보험·캐디(캐디 있는 곳). 카드 선결제 한 가지뿐이라 결제 때 붙는 수수료 안내가 없습니다.
// robots.txt 는 관리 화면만 막고, 누리집에 수집·복제 금지 조항이 없습니다(2027-01-01 확인). '送迎なし'(차량 없음) 요금만 씁니다.
// 사용법: node collectors/mgb/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, dow, isHoliday, Blocked } from '../agency/common.mjs';

const B = 'https://malaysiagolfbooking.com';
const AREA = { クアラルンプール: 'Kuala Lumpur', ランカウイ: 'Langkawi', イポー: 'Ipoh', ペナン: 'Penang', ジョホール: 'Johor', マラッカ: 'Malacca', コタキナバル: 'Kota Kinabalu', クチン: 'Kuching', パハン: 'Pahang', タイ: 'TH', フィリピン: 'PH' };
export const listOf = (html) => html.split('<figure class="ratio__image">').slice(1).map((b) => ({ area: plain((b.match(/<p class="t-center">([\s\S]*?)<\/p>/) || [])[1]), slug: (b.match(/archive__link" href="https:\/\/malaysiagolfbooking\.com\/my-golfcourse\/([^"/]+)\//) || [])[1], name: plain((b.match(/archive__link"[^>]*>([\s\S]*?)<\/a>/) || [])[1]) })).filter((x) => x.slug && AREA[x.area]);
export const pagesOf = (html) => Math.max(1, ...[...html.matchAll(/my-golfcourse\/page\/(\d+)\//g)].map((m) => Number(m[1])));
// 한 칸: '18,800円', '不可', '午前 24,800円 午後 22,800円', '午前不可 26,800円/午後' → { am, pm } (0 은 예약 불가)
export function cell(s) {
  const t = s.replace(/\s+/g, ''), v = [...t.matchAll(/([\d,]{4,7})円/g)].map((m) => num(m[1]));
  if (!v.length) return { am: 0, pm: 0 };
  const half = (w) => num((t.match(new RegExp(`${w}[:：]?([\\d,]{4,7})円`)) || t.match(new RegExp(`([\\d,]{4,7})円[/／(（]?${w}`)) || [])[1]);
  if (/午前|午後/.test(t)) { const am = /午前(は)?不可|午後のみ/.test(t) ? 0 : half('午前'), pm = /午後(は)?不可|午前のみ/.test(t) ? 0 : half('午後'); return am || pm ? { am, pm } : v.length === 1 && /午後のみ|午前不可/.test(t) ? { am: 0, pm: v[0] } : { am: 0, pm: 0 }; }
  return v.length === 1 ? { am: v[0], pm: v[0] } : { am: 0, pm: 0 };
}
export function courseOf(html, c) {
  const table = (html.match(/<table class="fee-list">[\s\S]*?<\/table>/) || [])[0];
  if (!table) return null;
  const fee = {};
  for (const tr of table.match(/<tr>[\s\S]*?<\/tr>/g) || []) {
    const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => plain(m[1])), n = Number((td[0]?.match(/^(\d)\s*名/) || [])[1]);
    if (n && td.length >= 5) fee[n] = { wd: cell(td[3]), we: cell(td[4]) };
  }
  const t = plain(html), head = t.slice(Math.max(0, t.indexOf('お1人様あたりの料金')), t.indexOf('お1人様あたりの料金') + 60), note = (t.match(/【プレイ料金に含まれるもの】(.*?)ゴルフ場の予約申し込み/) || [])[1] || '';
  const off = (t.match(/([月火水木金])曜(?:日)?(?:が|は)?定休/) || [])[1], caddie = /キャディ付/.test(head), self = /セルフ/.test(head);
  return {
    ...c, fee, caddie, self, cart: /カート代/.test(note), off: off ? '日月火水木金土'.indexOf(off) : null, nine: /9\s*ホールのみ/.test(note), hcp: /ハンディキャップ証明書の提示が必要/.test(note), extra: /別途|追加料金|現地(にて|で)?(お)?支払/.test(note) ? note.slice(0, 220) : null,
    address: (t.match(/所在地\s*(.{8,140}?)\s*アクセス方法/) || t.match(/所在地\s*(.{8,140}?)\s*TEL/) || [])[1] || null,
  };
}
export function rowsOf(c, d) {
  const cc = AREA[c?.area] === 'PH' ? 'PH' : AREA[c?.area] === 'TH' ? 'TH' : 'MY';
  if (!c || cc === 'PH' && /^2027-(01-01|02-06|03-2[5-8]|04-09)$/.test(d) || isHoliday(cc, d) || (c.off != null && dow(d) === c.off)) return []; // 주마다 다른 공휴일 요금은 확인할 수 없어 비웁니다
  const k = dow(d) === 0 || dow(d) === 6 ? 'we' : 'wd', out = [], ns = Object.keys(c.fee).map(Number);
  for (const h of ['am', 'pm']) {
    const ok = ns.filter((n) => c.fee[n][k][h] > 0), n = ok.includes(4) ? 4 : Math.max(...ok);
    if (!ok.length) continue;
    const price = c.fee[n][k][h], same = out.find((x) => x.price === price && x.party === n);
    if (same) { same.slot = null; same.minPlayers = Math.min(same.minPlayers, ...ok); continue; }
    out.push({
      country: cc, courseId: c.slug, courseName: c.name, area: cc === 'MY' ? AREA[c.area] : null, address: c.address, price, cur: 'JPY', holes: 18, party: n, minPlayers: Math.min(...ok), price2: n > 2 && c.fee[2]?.[k][h] > 0 && c.fee[2][k][h] !== price ? c.fee[2][k][h] : null,
      slot: h === 'am' ? '오전' : '오후', caddie: c.caddie, noCaddie: c.self, cart: c.cart, ...(c.nine ? { nineTwice: true } : {}), ...(c.hcp ? { handicap: true } : {}), reserveUrl: `${B}/my-golfcourse/${c.slug}/`,
    });
  }
  return out;
}
async function main() {
  const dates = datesArg(), got = [];
  try {
    const first = await page(`${B}/my-golfcourse/`), list = listOf(first);
    for (let p = 2; p <= Math.min(pagesOf(first), 15); p++) list.push(...listOf(await page(`${B}/my-golfcourse/page/${p}/`)));
    for (const c of new Map(list.map((x) => [x.slug, x])).values()) {
      const r = courseOf(await page(`${B}/my-golfcourse/${c.slug}/`), c);
      if (!r) { console.log(`요금표 없음: ${c.slug} ${c.name}`); continue; }
      got.push(r); if (r.extra || (!r.caddie && !r.self)) console.log(`확인: ${c.slug} ${c.name} ${r.extra || '캐디 여부 안내 없음'}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`말레이시아 골프부킹 수집 중단: ${e.message}`); }
  await save('mgb', dates, (d) => got.flatMap((c) => rowsOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
