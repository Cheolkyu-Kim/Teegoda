// 타이골프(thaigolf.jp) 태국 수집기. 방콕 주변·파타야 골프장의 평일·주말 1인 요금(바트)을 적용 기간과 함께 공개하는 일본어 예약 대행입니다.
// 화면 안내: '平日：3,300THB 土・日・祝：3,600THB キャディー・電動カート 含みます。(2027年10月31日まで有効)'. 타이 공휴일은 주말 요금.
// 현지에서 바트로 내는 방법을 고르면 카드·송금 수수료가 붙지 않습니다. robots.txt 는 상품 화면을 막지 않고 약관(agreement)에 수집·복제 금지 조항이 없습니다(2027-01-01 확인).
// 기간이 지난 요금표는 넣지 않습니다. 사용법: node collectors/thaigolfjp/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, num, isWeekend, Blocked } from '../agency/common.mjs';

const B = 'https://thaigolf.jp/index.php';
export const listOf = (html) => [...html.matchAll(/href="https:\/\/thaigolf\.jp\/index\.php\/tour\/([^"/]+)\/"[\s\S]*?<h4>([^<]+)<\/h4>/g)].map((m) => ({ slug: m[1], name: plain(m[2]) }));
export const pagesOf = (html) => Number((html.match(/Page \d+ of (\d+)/) || [])[1]) || 1;
const half = (s) => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/，/g, ',').replace(/（/g, '(').replace(/）/g, ')');
export function courseOf(html, c) {
  const t = half(plain(html)), a = t.search(/平\s*日\s*[:：]/), s = a < 0 ? '' : t.slice(a, a + 320);
  const wd = num((s.match(/^平\s*日\s*[:：]\s*([\d,]{4,6})/) || [])[1]), we = num((s.match(/土[・･、]?日(?:[・･、]?祝日?)?\s*[:：]\s*([\d,]{4,6})/) || [])[1]);
  const v = s.match(/(\d{4})年\s*(\d{1,2})月\s*(?:(\d{1,2})日)?\s*まで有効/);
  if (!wd || !v) return null;
  const inc = (s.match(/(キャディ[\s\S]{0,40}?含みます)/) || [])[1] || '', box = (t.match(/料金に含まれるもの(.*?)料金に含まれないもの/) || [])[1] || '';
  return {
    ...c, wd, we: we || null, to: `${v[1]}-${v[2].padStart(2, '0')}-${v[3] ? v[3].padStart(2, '0') : String(new Date(Date.UTC(Number(v[1]), Number(v[2]), 0)).getUTCDate())}`, text: s.slice(0, 160),
    caddie: /キャディ/.test(inc) || /キャディ/.test(box), cart: /カート/.test(inc) || /カート/.test(box), nine: /9\s*HOLE/i.test(t.slice(Math.max(0, a - 60), a)) && !/18\s*HOLE/i.test(t.slice(Math.max(0, a - 60), a)),
    address: (t.match(/所\s*在\s*地[・･.…:：\s]*([^ぁ-ん]{10,160}?)\s*TEL/) || [])[1]?.trim() || null,
  };
}
export function rowOf(c, d) {
  const price = c && d <= c.to && !c.nine ? (isWeekend('TH', d) ? c.we : c.wd) : 0;
  return price > 0 ? { country: 'TH', courseId: c.slug, courseName: c.name, address: c.address, price, cur: 'THB', holes: 18, caddie: c.caddie, cart: c.cart, reserveUrl: `${B}/tour/${c.slug}/` } : null;
}
async function main() {
  const dates = datesArg(), got = [];
  try {
    const first = await page(`${B}/golf-list/`), list = listOf(first);
    for (let p = 2; p <= Math.min(pagesOf(first), 10); p++) list.push(...listOf(await page(`${B}/golf-list/page/${p}/`)));
    for (const c of new Map(list.map((x) => [x.slug, x])).values()) {
      const r = courseOf(await page(`${B}/tour/${c.slug}/`), c);
      if (r) got.push(r); console.log(r ? `${r.slug} ${r.name} 평일 ${r.wd} 주말 ${r.we} ~${r.to} 캐디 ${r.caddie} 카트 ${r.cart}` : `요금표 없음·기간 없음: ${c.slug} ${c.name}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`타이골프 수집 중단: ${e.message}`); }
  await save('thaigolfjp', dates, (d) => got.map((c) => rowOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
