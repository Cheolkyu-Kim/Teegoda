// 요금표를 공개하는 현지 여행사(예약 요청 뒤 확정) 수집기들이 함께 쓰는 도구. 목록·상품 화면만 천천히 읽고, 막히면(401·403·429) 우회하지 않고 멈춥니다.
import { writeFile, mkdir } from 'node:fs/promises';

const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const unesc = (s = '') => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;|&#0?38;/g, '&').replace(/&#8211;|&ndash;/g, '-').replace(/&#8217;|&#0?39;|&rsquo;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
export const plain = (s = '') => unesc(s.replace(/<(script|style)[^>]*>.*?<\/\1>/gs, ' ').replace(/<[^>]+>/g, ' ')).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim().normalize('NFC');
export const num = (s = '') => Number(String(s).replace(/[^\d.]/g, '')) || 0;
export const dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();

// 현지 공휴일. 예약처가 '공휴일은 주말 요금'이라고 적은 곳은 주말로, 기준을 모르는 곳은 그 날짜를 비웁니다.
export const HOLIDAYS = {
  TH: ['2027-01-01', '2027-02-21', '2027-02-22', '2027-04-06', '2027-04-13', '2027-04-14', '2027-04-15', '2027-05-04', '2027-05-20', '2027-06-03', '2027-07-19', '2027-07-20', '2027-07-28', '2027-08-12', '2027-10-13', '2027-12-06', '2027-12-10', '2027-12-31'],
  MY: ['2027-01-01', '2027-01-22', '2027-02-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-24', '2027-03-09', '2027-03-10', '2027-03-11', '2027-05-01', '2027-05-16', '2027-05-17', '2027-05-20', '2027-06-06', '2027-06-07', '2027-08-15', '2027-08-31', '2027-09-16', '2027-12-25'],
  LA: ['2027-01-01', '2027-03-08', '2027-04-14', '2027-04-15', '2027-04-16', '2027-05-01', '2027-12-02'],
};
export const isHoliday = (cc, d) => (HOLIDAYS[cc] || []).includes(d);
export const isWeekend = (cc, d) => dow(d) === 0 || dow(d) === 6 || isHoliday(cc, d);

export function datesArg(argv = process.argv) {
  const i = argv.findIndex((x) => x === '--dates' || x === '--date');
  const dates = (i > 0 ? argv[i + 1] || '' : '').split(/[\s,]+/).filter(Boolean);
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  return dates;
}

export class Blocked extends Error {}
// 한 화면 읽기. 404 는 빈 글, 막히면 Blocked.
export async function page(url, { gap = 1200, body, headers } = {}) {
  for (const wait of [0, 6000, 25000]) {
    if (wait) await sleep(wait);
    let r; try { r = await fetch(url, { method: body ? 'POST' : 'GET', body, headers: { ...H, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...headers }, signal: AbortSignal.timeout(45000) }); } catch { continue; }
    if ([401, 403, 429].includes(r.status)) throw new Blocked(`HTTP ${r.status} ${url}`);
    if (r.status === 404) { await sleep(gap); return ''; }
    if (r.ok) { const t = await r.text(); await sleep(gap); return t; }
  }
  return '';
}

// 날짜별 파일 저장. rowsOf(날짜) → 줄 목록. 빈 날은 파일을 만들지 않아요(지난 값이 지워지지 않게).
export async function save(source, dates, rowsOf) {
  await mkdir('data', { recursive: true });
  for (const d of dates) {
    const rows = rowsOf(d).filter(Boolean).map((r) => ({ source, ...r, playDate: d, fetchedAt: new Date().toISOString() }));
    if (rows.length) await writeFile(`data/${source}-${d}.json`, JSON.stringify(rows, null, 1));
    console.log(`${d}: ${rows.length}건 · 골프장 ${new Set(rows.map((r) => r.courseId)).size}곳`);
  }
}
// 날짜 없는 요금표라 정기 휴장일을 따로 뺍니다. 아퀠라는 화요일 휴장(phuketgolfleisure.com 코스 안내 'Open Daily (Closed Tues)', 2027-01-01 확인).
export const closedOn = (name, d) => /aquella/i.test(name) && new Date(`${d}T00:00:00Z`).getUTCDay() === 2;
