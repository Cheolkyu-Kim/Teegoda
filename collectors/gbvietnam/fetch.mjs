// 골프부킹비엣남(golf-booking.vn) 베트남 수집기. 해외 손님용 카드 결제 안내(영어·한국어·일본어·중국어)가 있는 예약 대행입니다. 골프부킹(golfbooking.com.vn)과 다른 회사예요.
// robots.txt 가 상품 화면을 막지 않고, '정책·규정' 글에 자동 수집 금지 조항이 없습니다(2027-01-01 확인).
// 같은 골프장을 외국인(Inbound)·내국인(Domestic, Vietnamese) 상품으로 나눠 팝니다. 내국인 상품은 쓰지 않아요.
// 목록 화면(7쪽)에 골프장마다 평일가·주말가가 있고, 날짜를 골라도 이 두 금액만 나옵니다(바나힐·땀다오 7개 요일로 확인).
// 금요일을 평일로 보는지 주말로 보는지는 골프장마다 달라서 다음 금요일 화면을 한 번씩 열어 확인합니다.
// 사용법: node collectors/gbvietnam/fetch.mjs --dates "2027-01-16 2027-01-17"
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const B = 'https://golf-booking.vn';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const HOLIDAY = /-(01-01|04-30|05-01|09-02)$|^2027-02-0[4-9]$|^2027-02-1[01]$/; // 공휴일 요금은 따로라 비워 둡니다
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (s = '') => s.replace(/<[^>]+>/g, ' ').replace(/&amp;|&#0?38;/g, '&').replace(/&#8211;|–/g, '-').replace(/&#8217;/g, "'").replace(/\s+/g, ' ').trim().normalize('NFC');
const num = (s = '') => Number(String(s).replace(/\D/g, '')) || 0;

// 목록 화면 → 골프장마다 { slug, title, name, who, weekday, weekend, address, image }
export function listOf(html) {
  const out = [];
  for (const b of html.split(/<div class="golf-course-teetime">/).slice(1)) {
    const slug = (b.match(/golf-booking\.vn\/san-pham\/([a-z0-9-]+)\//) || [])[1], title = plain((b.match(/<strong>([^<]+)<\/strong>/) || [])[1]);
    const price = (label) => num((b.match(new RegExp(`${label}</p>\\s*<p[^>]*>.*?notranslate">([\\d.]+)<`, 's')) || [])[1]);
    if (!slug || !title) continue;
    const who = /inbound/i.test(title) ? 'inbound' : /domestic|dosmetic|vietnamese/i.test(title) ? 'domestic' : 'all';
    out.push({
      slug, title, name: title.replace(/\s*-\s*(inbound|domestic|dosmetic|vietnamese)\s*$/i, '').trim(), who, weekday: price('Giá ngày thường'), weekend: price('Giá cuối tuần'),
      address: plain((b.match(/fa-map-marker-alt"><\/i>([^<]*)</) || [])[1]), image: (b.match(/<img[^>]+src="(https:\/\/golf-booking\.vn\/wp-content\/uploads\/[^"]+)"/) || [])[1] || null, holes: num((b.match(/Số lỗ:\s*(\d+)/) || [])[1]) || null,
    });
  }
  return out;
}
export const pagesOf = (html) => Math.max(1, ...[...html.matchAll(/tat-ca-san-golf\/page\/(\d+)\//g)].map((m) => Number(m[1])));
// 상품 화면(날짜 고른 것) → 티타임 [{time, desc, holes, price}]
export function slotsOf(html) {
  return html.split('<div class="item-tee">').slice(1).map((b) => ({
    time: (b.match(/<span>(\d{1,2}:\d{2})<\/span>/) || [])[1] || null, desc: plain((b.match(/item-tee__desc">([^<]*)</) || [])[1]),
    holes: num((b.match(/(\d+)\s*lỗ<\/span>/) || [])[1]), price: num((b.match(/item-tee__price">.*?notranslate">([\d.]+)</s) || [])[1]),
  })).filter((x) => x.time && x.price > 0);
}
// c: 목록 한 곳, s: { friday 티타임 목록 } → 그 날짜의 줄. 금액이 목록과 다르면(1,000동 넘게) 믿을 수 없어 넣지 않습니다.
export function rowOf(c, slots, date, now = Date.now()) {
  if (HOLIDAY.test(date) || c.who === 'domestic' || !slots?.length) return null;
  const near = (a, b) => b > 0 && Math.abs(a - b) <= 1000, fri = slots[0].price;
  if (slots.some((x) => x.price !== fri || x.holes !== 18)) return null; // 시간마다 금액이 다르거나 18홀이 아닌 상품은 날짜별로 확인할 수 없어 뺍니다
  if (!near(fri, c.weekday) && !near(fri, c.weekend)) return null;
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(), price = dow === 5 ? fri : dow === 0 || dow === 6 ? c.weekend : c.weekday;
  if (!(price > 0)) return null;
  const times = slots.map((x) => x.time.padStart(5, '0')).sort(), desc = slots[0].desc;
  return {
    source: 'gbvietnam', country: 'VN', courseId: c.slug, courseName: c.name, address: c.address, imageUrl: c.image, playDate: date, teeFrom: times[0], teeTo: times.at(-1), price: Math.round(price / 1000) * 1000, cur: 'VND', rate: c.who, holes: 18,
    caddie: /caddie|caddy/i.test(desc), cart: /buggy|cart/i.test(desc), includes: desc, reserveUrl: `${B}/san-pham/${c.slug}/?&timemax=21&timemin=5&pricemax=20000000&pricemin=0&date=${date.slice(8)}%20${date.slice(5, 7)}%20${date.slice(0, 4)}`, fetchedAt: new Date(now).toISOString(),
  };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  const get = async (u) => {
    for (const wait of [0, 8000, 30000]) {
      if (wait) await sleep(wait);
      let r; try { r = await fetch(u, { headers: H, signal: AbortSignal.timeout(45000) }); } catch { continue; }
      if (r.status === 403 || r.status === 429 || r.status === 401) throw new Error(`HTTP ${r.status} ${u}`); // 막으면 우회하지 않고 멈춥니다
      if (r.ok) { const t = await r.text(); await sleep(1200); return t; }
      if (r.status === 404) return '';
    }
    return '';
  };
  const list = new Map(), got = [];
  try {
    for (let p = 1, n = 2; p <= n && p <= 15; p++) { const t = await get(`${B}/danh-muc-san-pham/tat-ca-san-golf/${p > 1 ? `page/${p}/` : ''}`); n = Math.max(n, pagesOf(t)); for (const c of listOf(t)) list.set(c.slug, c); }
    let f = new Date(Date.now() + 7 * 3600e3 + 3 * 86400e3); while (f.getUTCDay() !== 5 || HOLIDAY.test(f.toISOString().slice(0, 10))) f = new Date(f.getTime() + 86400e3);
    const fd = f.toISOString().slice(0, 10);
    const use = [...list.values()].filter((c) => c.who !== 'domestic' && (c.weekday || c.weekend));
    console.log(`상품 ${list.size}개 중 외국인·공통 ${use.length}개, 금요일 확인 날짜 ${fd}`);
    for (const c of use) { const slots = slotsOf(await get(rowOf({ ...c, weekday: 1, weekend: 1 }, [{ time: '06:00', price: 1, holes: 18, desc: '' }], fd)?.reserveUrl || `${B}/san-pham/${c.slug}/`)); got.push([c, slots]); if (!rowOf(c, slots, fd)) console.log(`제외: ${c.title} 평일 ${c.weekday} 주말 ${c.weekend} 금요일 ${[...new Set(slots.map((x) => `${x.price}/${x.holes}홀`))].join(',') || '티타임 없음'}`); }
  } catch (e) { console.log(`골프부킹비엣남 수집 중단: ${e.message}`); }
  if (!got.length) return;
  await mkdir('data', { recursive: true });
  for (const d of dates) {
    const rows = got.map(([c, s]) => rowOf(c, s, d)).filter(Boolean);
    if (rows.length) await writeFile(`data/gbvietnam-${d}.json`, JSON.stringify(rows, null, 1));
    console.log(`${d}: VN ${rows.length}곳`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
