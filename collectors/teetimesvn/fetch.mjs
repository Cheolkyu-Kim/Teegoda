// 티타임스 베트남(teetimes.vn, 호찌민 골프트립 아시아) 수집기. 외국인 손님용 영어 예약 사이트(한국어 상담 가능)입니다.
// robots.txt 는 /wp-admin/ 만 막고 admin-ajax.php 는 허용, 이용 안내에 자동 수집 금지 조항이 없습니다(2027-01-01 확인).
// 골프장 화면에서 날짜를 고르면 부르는 공개 조회(action=api_marketing_golf)를 읽습니다. 답에는 기간(date_from~date_to)과
// 요일·시간대별 1인 금액, 포함 항목(Green fee 18 holes · Caddy fee · Shared golf cart)이 들어 있어 골프장마다 한두 번이면 됩니다.
// 영어 사이트 가격(lang=en)만 씁니다. 카드 결제는 2% 수수료가 붙는다고 안내되어 있어 화면을 만들 때 더합니다.
// 사용법: node collectors/teetimesvn/fetch.mjs --dates "2027-01-16 2027-02-01"
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const B = 'https://teetimes.vn';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const HOLIDAY = /-(01-01|04-30|05-01|09-02)$|^2027-02-0[4-9]$|^2027-02-1[01]$/; // 공휴일 요금은 따로라 비워 둡니다
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ent = (s = '') => s.replace(/&amp;|&#0?38;/g, '&').replace(/&#8217;|&#0?39;/g, "'").replace(/&#8211;/g, '–').replace(/\s+/g, ' ').trim();

// 목록 화면 → 골프장 주소·이름 (행사 글은 빼요)
export function listOf(html) {
  const out = new Map();
  for (const [, u, t] of html.matchAll(/<h\d[^>]*>\s*<a[^>]+href="(https:\/\/teetimes\.vn\/[^"]+)"[^>]*>([^<]+)<\/a>/g)) {
    const name = ent(t);
    if (!/promotion|special offer|play \d+|car rental|pay \d+/i.test(name)) out.set(u, name);
  }
  return out;
}
export const pagesOf = (html) => Math.max(1, ...[...html.matchAll(/vietnam-golf-courses\/page\/(\d+)\//g)].map((m) => Number(m[1])));
// 골프장 화면 → 조회에 필요한 번호. 스크립트가 base64 로 들어 있어 풀어서 찾습니다.
export function idOf(html) {
  const js = [html, ...[...html.matchAll(/src="data:text\/javascript;base64,([^"]+)"/g)].map((m) => Buffer.from(m[1], 'base64').toString('utf8'))].find((t) => /api_marketing_golf/.test(t)) || '';
  const golfId = (js.match(/var golfId\s*=\s*"?(\d+)/) || [])[1], nonce = (js.match(/action\s*:\s*["']api_marketing_golf["']\s*,\s*security\s*:\s*["']([0-9a-f]+)["']/) || [])[1];
  const place = ent((html.match(/<th[^>]*>Position<\/th>\s*<td[^>]*>([^<]+)</i) || [])[1] || '');
  return golfId && nonce ? { golfId, nonce, place } : null;
}
const hm = (t) => (t ? String(t).slice(0, 5) : null);
// 기간 가격표 하나 + 날짜 → 가격 줄. 그린피·캐디·카트가 모두 적힌 18홀만, 여성·시니어 조건이나 무제한 라운드는 빼요.
export function rowsOf(e, c, date, now = Date.now()) {
  if (!e || HOLIDAY.test(date) || (e.lang && e.lang !== 'en') || date < e.date_from || date > e.date_to) return [];
  const dow = String(new Date(`${date}T00:00:00Z`).getUTCDay() || 7), out = [];
  for (const p of e.marketing_prices || []) {
    const inc = (p.include || []).join(', ');
    if (!(p.date_ranges || []).map(String).includes(dow) || !(Number(p.price_sell) > 0)) continue;
    if (!/green fee 18 holes/i.test(inc) || /lad(y|ies)|senior|junior|unlimited|36 holes|27 holes|member|stay/i.test(inc)) continue;
    out.push({
      source: 'teetimesvn', country: 'VN', region: c.place || '', courseId: String(c.golfId), courseName: c.name, playDate: date, teeFrom: hm(p.time_from), teeTo: hm(p.time_to),
      price: Number(p.price_sell), cur: 'VND', holes: 18, caddie: /caddy|caddie/i.test(inc), cart: /cart|buggy/i.test(inc), meal: /meal|breakfast|lunch/i.test(inc), include: inc,
      reserveUrl: c.url, fetchedAt: new Date(now).toISOString(),
    });
  }
  return out;
}

export async function collect(dates, log = console.log) {
  let blocked = false;
  async function req(url, opt = {}) {
    for (const wait of [0, 8000, 30000]) {
      if (wait) await sleep(wait);
      let r;
      try { r = await fetch(url, { ...opt, headers: { ...H, ...opt.headers }, signal: AbortSignal.timeout(40000) }); } catch { continue; }
      if (r.status === 403 || r.status === 429 || r.status === 401) { blocked = true; throw new Error(`HTTP ${r.status} ${url}`); } // 막으면 우회하지 않고 멈춥니다
      if (r.ok) { const t = await r.text(); await sleep(1000); return t; }
      if (r.status === 404 || r.status === 400) return '';
    }
    return '';
  }
  const list = new Map(), entries = [];
  for (let p = 1, n = 2; p <= n && p <= 20; p++) {
    const html = await req(`${B}/vietnam-golf-courses/${p > 1 ? `page/${p}/` : ''}`);
    n = Math.max(n, pagesOf(html)); // 쪽 번호는 둘째 쪽부터 끝까지 나와요
    for (const [u, name] of listOf(html)) list.set(u, name);
  }
  log(`골프장 ${list.size}곳`);
  for (const [url, name] of list) {
    if (blocked) break;
    const id = idOf(await req(url));
    if (!id) { log(`조회 번호 없음: ${name}`); continue; }
    const got = [];
    for (const d of dates) {
      if (got.some((e) => d >= e.date_from && d <= e.date_to)) continue;
      const t = await req(`${B}/wp-admin/admin-ajax.php`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', Referer: url }, body: new URLSearchParams({ golfId: id.golfId, date: d, action: 'api_marketing_golf', security: id.nonce }) });
      let j; try { j = JSON.parse(t); } catch { break; }
      const e = Object.values(j?.data || {}).filter((x) => x?.date_from && String(x.golf_id) === id.golfId);
      if (!e.length) { if (!got.length && d !== dates[0]) break; continue; } // 두 날짜 연속 없으면 가격을 안 올린 골프장
      got.push(...e);
    }
    entries.push({ c: { golfId: id.golfId, name, url, place: id.place }, got });
  }
  return entries;
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean).sort();
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  let entries;
  try { entries = await collect(dates); } catch (e) { console.log(`티타임스 베트남 수집 중단: ${e.message}`); return; }
  await mkdir('data', { recursive: true });
  if (args.raw) await writeFile(args.raw, JSON.stringify(entries));
  for (const d of dates) {
    const rows = entries.flatMap(({ c, got }) => { const e = got.filter((x) => d >= x.date_from && d <= x.date_to).sort((a, b) => (a.date_from < b.date_from ? 1 : -1))[0]; return rowsOf(e, c, d); });
    if (!rows.length) { console.log(`${d}: 0곳`); continue; }
    await writeFile(`data/teetimesvn-${d}.json`, JSON.stringify(rows, null, 1));
    console.log(`${d}: VN ${new Set(rows.map((r) => r.courseId)).size}곳, ${rows.length}건`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
