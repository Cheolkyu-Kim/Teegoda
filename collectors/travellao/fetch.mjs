// 트래블라오(travellao.com) 라오스 수집기. 한국 여행사이고 골프장마다 기간이 적힌 평일·주말 1인 요금표(달러, 18홀)를 공개합니다.
// 포함 항목(그린피·캐디피·카트)은 화면의 '포함 사항'에 적힌 것만 씁니다. 회원 가입 뒤 예약 요청, 승인되면 확정.
// robots.txt 는 막는 경로가 없고, 약관의 금지는 회사에 지적재산권이 있는 글·사진의 영리 복제예요(2027-01-01 확인). 글·사진은 가져오지 않습니다.
// 사용법: node collectors/travellao/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, plain, dow, isHoliday, Blocked } from '../agency/common.mjs';

const B = 'https://travellao.com';
const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = (n) => String(n).padStart(2, '0');
// '2026년 11월 ~ 2027년 3월', '2027년 3월 1~14일', '2026년 12월 / 2027년 2월' → [[시작, 끝], …]
export function periodsOf(s = '') {
  const out = [], t = s.replace(/[–~]/g, '~').replace(/\s+/g, ' ');
  for (const part of t.split('/')) {
    const m = part.match(/(\d{4})년\s*(\d{1,2})월(?:\s*(\d{1,2})\s*일?)?(?:\s*~\s*(?:(\d{4})년)?\s*(?:(\d{1,2})월)?\s*(?:(\d{1,2})일)?)?/);
    if (!m) continue;
    const [, y, mo, d1, y2, mo2, d2] = m, Y = Number(y2 || y), M = Number(mo2 || mo), range = /~/.test(part);
    out.push([`${y}-${pad(mo)}-${pad(d1 || 1)}`, `${Y}-${pad(M)}-${pad(d2 || (range || !d1 ? last(Y, M) : d1))}`]);
  }
  return out;
}
export function courseOf(html, slug) {
  const t = plain(html), title = plain((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || html.match(/<title>([^<]*)/) || [])[1]);
  const i = html.indexOf('라운딩 요금');
  if (i < 0 || !title) return null;
  const sec = html.slice(i, i + 6000), head = plain((sec.match(/<p>\s*<strong>[\s\S]*?<\/p>/) || [])[0]);
  if (!/18홀/.test(head) || !/USD/.test(head)) return null;
  const table = (sec.match(/<table[\s\S]*?<\/table>/) || [''])[0], rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) => [...m[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => plain(c[1])));
  const h = rows[0] || [], wd = h.indexOf('평일'), we = h.indexOf('주말');
  if (wd < 0 || we < 0) return null;
  const all = periodsOf(head), usd = (s) => Number((String(s).match(/\$\s*(\d+(?:\.\d+)?)/) || [])[1]) || 0;
  const rates = rows.slice(1).map((r) => ({ periods: wd > 0 ? periodsOf(r[0]) : all, wd: usd(r[wd]), we: usd(r[we]) })).filter((r) => r.periods.length && (r.wd || r.we));
  const inc = (t.match(/✓ 포함 사항(.*?)불포함 사항/) || [])[1] || '';
  return {
    slug, title, name: title.replace(/^\[[^\]]*\]\s*/, '').replace(/\(.*$/, '').replace(/\s*[–-]\s*[A-Z]{3,5}\d*.*$/, '').trim(), rates,
    caddie: /캐디피/.test(inc), cart: /카트/.test(inc), noCart: /카트\s*없/.test(t) || (!/카트/.test(inc) && /도보|노카트|워킹/.test(t)), min: Number((t.match(/성수기\([^)]*\)는\s*(\d)인 이상/) || t.match(/기본 (\d)인 이상/) || [])[1]) || null,
    odd: (t.match(/홀수 인원 카트 추가금:\s*([^()]*\$\s*\d+(?:\s*\/\s*주말\s*\$\s*\d+)?)/) || [])[1]?.trim() || null,
  };
}
export function rowOf(c, d) {
  if (isHoliday('LA', d)) return null; // 공휴일 요금이 적혀 있지 않아 비웁니다
  const r = c?.rates.find((x) => x.periods.some(([a, b]) => d >= a && d <= b)), we = dow(d) === 0 || dow(d) === 6, price = r && (we ? r.we : r.wd);
  if (!price) return null;
  return {
    country: 'LA', courseId: c.slug, courseName: c.name, area: /lpq/.test(c.slug) ? 'Luang Prabang' : /vvg/.test(c.slug) ? 'Vang Vieng' : 'Vientiane', price, cur: 'USD', holes: 18,
    caddie: c.caddie, cart: c.cart, ...(c.noCart ? { noCart: true } : {}), ...(c.min ? { minPlayers: c.min } : {}), ...(c.odd ? { oddCart: c.odd } : {}), reserveUrl: `${B}/tour/${c.slug}/`,
  };
}
async function main() {
  const dates = datesArg(), list = [];
  try {
    const home = await page(`${B}/golf/`);
    for (const slug of new Set([...home.matchAll(/travellao\.com\/tour\/(g-(?:vte|lpq|vvg)[a-z0-9-]*)\//g)].map((m) => m[1]))) {
      const c = courseOf(await page(`${B}/tour/${slug}/`), slug);
      if (c?.rates.length) list.push(c); else console.log(`요금표를 못 읽음: ${slug}`);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`트래블라오 수집 중단: ${e.message}`); }
  await save('travellao', dates, (d) => list.map((c) => rowOf(c, d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
