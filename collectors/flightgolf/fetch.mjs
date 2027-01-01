// 플라이트골프(flightgolf.com.vn, 하노이) 베트남 골프장 이달 요금표 수집기. 한국어 화면(/ko/bang-gia/)이 있습니다.
// robots.txt 가 요금표와 조회 주소(wp-json)를 막지 않고, 이용약관에 자동 수집 금지 조항이 없습니다(2027-01-01 확인).
// 요금표 화면이 부르는 공개 조회(golfdata/v1/bang-gia-v2)를 하루 한 번 읽습니다. 골프장 약 74곳의 요일·시간대별 1인 금액이 들어 있어요.
//   gia-wd-fl / gia-wk-fl = 플라이트골프 평일/주말 금액, gia-wd-pl / gia-wk-pl = 골프장 현장 금액(쓰지 않음)
// 화면 안내: '18홀 티타임 기준, 그린피·캐디·카트 1/2 포함'.
// 내국인(Nội địa)·외국인(Inbound)·한국인(Inbound Hàn) 요금이 나뉜 곳은 한국인 > 외국인 순으로 쓰고, 내국인 요금은 쓰지 않습니다.
// 요금표는 화면 제목에 적힌 달('tháng 1')의 것이라 그 달 날짜에만 씁니다. 베트남 공휴일은 요금이 따로 없어 비워 둡니다.
// 사용법: node collectors/flightgolf/fetch.mjs --dates "2027-01-16 2027-01-17"
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const B = 'https://flightgolf.com.vn', PAGE = `${B}/ko/bang-gia/`;
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const HOLIDAY = /-(01-01|04-30|05-01|09-02)$|^2027-02-0[4-9]$|^2027-02-1[01]$/;
const plain = (s = '') => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&#8211;/g, '-').replace(/\s+/g, ' ').trim().normalize('NFC');

// 'Thứ 2 - Thứ 6', 'Thứ 3 & Thứ 5 - Chủ Nhật' → 요일 번호 목록(일=0). 요일이 없으면 null
export function daysOf(s) {
  const t = plain(s).toLowerCase(), D = (x) => (/^ch/.test(x) ? 0 : Number(x.replace(/\D/g, '')) - 1), out = new Set();
  for (const [, a, b] of t.matchAll(/(thứ [2-7]|chủ nhật)(?:\s*-\s*(thứ [2-7]|chủ nhật))?/g)) {
    if (!b) { out.add(D(a)); continue; }
    for (let d = D(a); ; d = (d + 1) % 7) { out.add(d); if (d === D(b)) break; }
  }
  return out.size ? [...out].sort() : null;
}
// 누구 요금인지. special = 여성·시니어·주니어·회원·프로·무제한·추가 홀·반짝 할인(취소 불가)·리조트 투숙객처럼 조건이 붙은 것
export function whoOf(s) {
  const t = plain(s).toLowerCase();
  if (/lady|senior|junior|cao niên|pga|member|unlimited|flash sale|(27|36|9) hố|giờ đèn|\bmen\b|walk/.test(t) || (/lưu trú/.test(t) && !/không lưu trú/.test(t))) return 'special';
  if (/việt nam.*nước ngoài/.test(t)) return 'special'; // 요일마다 대상이 다른 줄
  if (/hàn\b/.test(t)) return 'korean';
  if (/(inbound|ib) khác/.test(t)) return 'nonkorean';
  if (/nội địa\s*&\s*inbound/.test(t)) return 'all';
  if (/inbound|nước ngoài/.test(t)) return 'inbound';
  if (/nội địa|việt nam/.test(t)) return 'domestic';
  return 'all';
}
const hm = (h, m) => `${h.padStart(2, '0')}:${m}`;
export function timeOf(s) {
  const t = plain(s).toLowerCase().replace(/^(thứ 7|chủ nhật):?/, '').trim();
  const r = t.match(/(\d{1,2})h(\d{2})\s*-\s*(\d{1,2})h(\d{2})/); if (r) return { from: hm(r[1], r[2]), to: hm(r[3], r[4]) };
  const o = t.match(/(\d{1,2})h(\d{2})/);
  if (o && /^(sau|từ)/.test(t)) return { from: hm(o[1], o[2]), to: null };
  if (o && /^trước/.test(t)) return { from: null, to: hm(o[1], o[2]) };
  if (/^(giờ )?sáng( & giờ trưa)?/.test(t)) return { from: null, to: /trưa/.test(t) ? '15:00' : '11:59' };
  if (/^(chiều|giờ trưa)/.test(t)) return { from: '12:00', to: null };
  return { from: null, to: null };
}
export const moneyOf = (s) => { const m = plain(s).replace(/\(\*\)/g, '').trim().match(/^(\d{1,2}\.\d{3}\.\d{3})(?:\s*\/.*)?$/); return m ? Number(m[1].replace(/\./g, '')) : 0; };
const COURSE = [[/green course/i, 'Green Course'], [/reborn course/i, 'Reborn Course'], [/lumen course/i, 'Lumen Course'], [/sky course/i, 'Sky Course'], [/lake course/i, 'Lake Course'], [/rose course/i, 'Rose Course'], [/canyon/i, 'Canyon Course']];
const courseOf = (s) => (COURSE.find(([re]) => re.test(plain(s))) || [])[1] || null;

export function rowsOf(data, date, now = Date.now()) {
  if (HOLIDAY.test(date)) return [];
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(), today = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  const left = (Date.parse(date) - Date.parse(today)) / 86400e3, groups = new Map();
  for (const g of data) {
    const full = plain(g.ten_san), bonus = plain(g.bonus_chung), fee = plain(g.phi_xe_chung), from = whoOf(full.replace(/.*?\(/, '('));
    const name = full.replace(/\s*\((Nội địa|Inbound|Giá[^)]*)\)/gi, '').trim();
    const we = dow === 0 || dow === 6 || (dow === 5 && /thứ 6 áp dụng giá cuối tuần/i.test(`${bonus} ${fee}`));
    for (const t of g.gia_tee_time || []) for (const k of t.khung_gio || []) {
      const label = `${plain(t.ngay)} | ${plain(k.gio)}`;
      let who = whoOf(label); if (who === 'all' && from !== 'all') who = from;
      const days = daysOf(k.gio) || daysOf(t.ngay);
      if (who === 'special' || (days && !days.includes(dow))) continue;
      const lead = Number((label.match(/trước (\d) ngày/i) || [])[1]) || 0;
      if (left < lead || (/\(\*\)/.test(label) && /\(\*\)[^/]*không hoãn hủy/i.test(bonus)) || (/\(\*\) book trước/i.test(label))) continue; // 미리 예약·취소 불가 조건
      const price = moneyOf(k[we ? 'gia-wk-fl' : 'gia-wd-fl']);
      const course = courseOf(t.ngay), key = `${name}|${course || ''}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ g, name, course, who, price, lead, bonus, fee, ...timeOf(k.gio) });
    }
  }
  const out = [];
  for (const list of groups.values()) {
    const of = (w) => list.filter((x) => x.who === w);
    // 외국인 줄이 있는데 금액이 비어 있으면 가격 없음, '한국인 아닌 외국인' 요금만 있으면 한국 손님 요금을 몰라 넣지 않아요.
    const best = of('korean').length ? of('korean') : of('inbound').length ? of('inbound') : of('nonkorean').length ? [] : of('all');
    // 킹스 아일랜드는 세 코스(LS·MTV·KC)를 한 줄에 적고 플라이트골프 금액이 같아 코스마다 넣습니다.
    for (const x of best.flatMap((y) => (/Kings Island/i.test(y.name) && !y.course ? ['Kings Course', 'Lakeside Course', 'Mountain View Course'].map((course) => ({ ...y, course })) : [y]))) if (x.price > 0) out.push({
      source: 'flightgolf', country: 'VN', region: x.g.dia_phuong || '', courseId: String(x.g.san_id), courseName: x.name, course: x.course, playDate: date, teeFrom: x.from, teeTo: x.to,
      price: x.price, cur: 'VND', rate: x.who, holes: 18, cart: true, caddie: !/chưa bao gồm phí caddy/i.test(x.bonus), leadDays: x.lead || null,
      minPlayers: /chỉ nhận flight 3-4pax/i.test(x.bonus) && (dow === 0 || dow === 6) ? 3 : null, voucher: /phụ thuộc vào voucher/i.test(x.fee + x.bonus),
      oddCartFee: Number((x.fee.match(/lẻ( xe)?:?\s*(\d{3}[.,]\d{3})\s*$/i) || x.fee.match(/^()()(\d{3}[.,]\d{3})$/) || []).at(-1)?.replace(/[.,]/g, '')) || 0,
      reserveUrl: PAGE, detailUrl: x.g.link_dat_san || null, priceMonth: date.slice(0, 7), fetchedAt: new Date(now).toISOString(),
    });
  }
  return out;
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const want = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!want.length || !want.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  const get = async (u) => {
    let last = '';
    for (const wait of [0, 15000, 45000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      let r; try { r = await fetch(u, { headers: H, signal: AbortSignal.timeout(60000) }); } catch (e) { last = e.message; continue; }
      if (r.status === 403 || r.status === 429 || r.status === 401) throw new Error(`HTTP ${r.status} ${u}`); // 막으면 우회하지 않고 멈춥니다
      if (r.ok) return r.text();
      last = `HTTP ${r.status}`;
    }
    throw new Error(`${last} ${u}`);
  };
  let data, month;
  try {
    month = Number(((await get(PAGE)).match(/Bảng giá sân golf tháng\s*(\d{1,2})/i) || [])[1]);
    await new Promise((r) => setTimeout(r, 2000));
    data = JSON.parse(await get(`${B}/wp-json/golfdata/v1/bang-gia-v2/`));
  } catch (e) { console.log(`플라이트골프 수집 중단: ${e.message}`); return; }
  const now = new Date(Date.now() + 7 * 3600e3), y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
  if (!month) { console.log('요금표가 몇 월 것인지 화면에서 못 찾아 받지 않아요.'); return; }
  const ym = `${month < m - 6 ? y + 1 : y}-${String(month).padStart(2, '0')}`, dates = want.filter((d) => d.startsWith(ym));
  if (dates.length < want.length) console.log(`요금표가 ${ym} 것이라 다른 달 날짜 ${want.length - dates.length}개는 받지 않아요.`);
  await mkdir('data', { recursive: true });
  for (const d of dates) {
    const rows = rowsOf(data, d);
    await writeFile(`data/flightgolf-${d}.json`, JSON.stringify(rows, null, 1));
    console.log(`${d}: VN ${new Set(rows.map((r) => r.courseName)).size}곳, ${rows.length}건`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
