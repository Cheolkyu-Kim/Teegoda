// 베이골프(baygolf.vn, 하노이) 베트남 골프장 이달 요금표 수집기. 태국·싱가포르 골프장도 몇 곳 있습니다.
// robots.txt 에 막은 주소가 없고(Disallow 비어 있음), 이용약관에 자동 수집 금지 조항이 없습니다(2027-01-01 확인).
// 요금표 화면(/vi/bang-gia, 제목 '1월 요금표')이 부르는 공개 조회를 하루 한 번 읽습니다:
//   ServiceQuotation/service-quotation  골프장·요일·시간대·주중/주말·내국인(Nội địa/Domestic)·외국인(Inbound)·한국인(Inbound Korean) 요금
//   Filter/golf-course                  골프장 위치·사진
// 화면 안내: '18홀 티타임 기준, 그린피·캐디·카트(2인 1대) 포함'. 해외 골프장은 '해외 예약 수수료·송금 수수료 별도'.
// 날짜별 티타임 조회(BayGolf/tee-times)는 로그인 정보가 있어야 답하므로 쓰지 않습니다.
// 요금표는 이달 것이라 이달 날짜에만 씁니다. 공휴일 요금은 표에 따로 없어 베트남 공휴일은 비워 둡니다.
// 사용법: node collectors/baygolf/fetch.mjs --dates "2027-01-16 2027-01-17"
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const API = 'https://api.baygolf.vn/golf-booking-v5';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', Accept: 'application/json' };
const DOW = { sun: 0, mon: 1, tu: 2, tue: 2, wed: 3, thu: 4, thur: 4, fri: 5, sat: 6 };
const HOLIDAY = /-(01-01|04-30|05-01|09-02)$|^2027-02-0[4-9]$|^2027-02-1[01]$/;
const plain = (s = '') => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// 'Mon- Thu', 'Tue & Fri', 'Sat+SUn', 'Mon - Sun inbound' → 요일 번호 목록
export function daysOf(s = '') {
  const t = plain(s).toLowerCase().replace(/monday/g, 'mon');
  const out = new Set();
  const re = /\b(sun|mon|tue|tu|wed|thur|thu|fri|sat)\b(?:\s*-\s*\b(sun|mon|tue|tu|wed|thur|thu|fri|sat)\b)?/g;
  for (const [, a, b] of t.matchAll(re)) {
    if (!b) { out.add(DOW[a]); continue; }
    for (let d = DOW[a]; ; d = (d + 1) % 7) { out.add(d); if (d === DOW[b]) break; }
  }
  return [...out].sort();
}
// 누구 요금인지: korean(한국인 외국인 요금) / inbound(외국인) / domestic(내국인·현지 거주 타국인) / special(여성·시니어·무제한·투숙객 등) / all(구분 없음)
export function whoOf(r) {
  const t = `${plain(r.dayOfWeek)} ${plain(r.time)}`.toLowerCase();
  if (/lad(y|ie|ies)|senior|junio|for men|unlimited|guests? staying|hotel|next 18|after \d+ holes/.test(t)) return 'special';
  if (/non-?\s*korean/.test(t)) return 'nonkorean';
  if (/korean/.test(t)) return 'korean';
  if (/inbound|foreign/.test(t)) return 'inbound';
  if (/domestic|n[oộ]i [dđ][iị]a|expat|resident/.test(t)) return 'domestic';
  return 'all';
}
const hm = (h, m = '00') => `${String(h).padStart(2, '0')}:${m}`;
// 시간대 글자 → [{from, to}]. 모르는 글자는 null(쓰지 않고 로그로 남김)
export function timesOf(s = '') {
  const t = plain(s).toLowerCase().replace(/(\d{1,2})h(\d{2})/g, '$1:$2').replace(/for |only |domestic|inbound|korean|from 2 pax/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || /^all tee ?times?$|^all tee time$/.test(t)) return [{ from: null, to: null }];
  if (t === 'morning') return [{ from: '06:00', to: '11:59' }];
  if (t === 'afternoon') return [{ from: '12:00', to: null }];
  const rs = [...t.matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)].map(([, a, b, c, d]) => ({ from: hm(a, b), to: hm(c, d) }));
  if (rs.length) return rs;
  const one = t.match(/(\d{1,2}):(\d{2})/);
  if (one && /^(from|after|từ|tu)\b/.test(t) || one && /^từ/.test(t)) return [{ from: hm(one[1], one[2]), to: null }];
  if (one && /^before/.test(t)) return [{ from: null, to: hm(one[1], one[2]) }];
  return null;
}
export const surchargeOf = (s = '') => { const m = plain(s).match(/surcharge\s*([\d.]+)/i); if (!m) return 0; const n = Number(m[1].replace(/\./g, '')); return n > 0 && n < 100000 ? n * 10 : n; };

// 한 골프장의 요금표 줄들에서 그 날짜에 한국 손님이 쓸 줄만 고릅니다.
// 그 요일에 한국인 요금이 있으면 그것, 없으면 외국인 요금, 둘 다 없으면 구분 없는 요금. 외국인 줄이 있는데 금액이 비어 있으면(N/A) 가격 없음으로 둡니다.
// '한국인 아닌 거주 외국인(Non-Korean expats)' 요금만 있는 곳은 한국 손님 요금을 알 수 없어 넣지 않아요.
export function pick(rows, date) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(), we = dow === 0 || dow === 6;
  const on = rows.map((r) => ({ r, who: whoOf(r), days: daysOf(r.dayOfWeek) })).filter((x) => x.days.includes(dow));
  const of = (w) => on.filter((x) => x.who === w);
  const best = of('korean').length ? of('korean') : of('inbound').length ? of('inbound') : of('nonkorean').length ? [] : of('all');
  const wd = (x) => Number(x.r.dealerPrice) || 0, wk = (x) => Number(x.r.weekenDealerPrice) || 0;
  // 'Fri-Sun' 처럼 금요일이 주말 줄에만 있는 곳은 주말 금액을 씁니다.
  return best.map((x) => ({ ...x, price: we ? wk(x) : wd(x) || (dow === 5 && !x.days.includes(1) && x.days.includes(0) ? wk(x) : 0) })).filter((x) => x.price > 0);
}

export function rowsOf(data, info, date, now = Date.now()) {
  const by = new Map(), out = [], odd = new Set();
  for (const r of data) if (r.isActive !== false) (by.get(r.golfCourseId) || by.set(r.golfCourseId, []).get(r.golfCourseId)).push(r);
  for (const [id, rows] of by) {
    const type = plain(rows[0].serviceQuotationTypeName), cc = /THÁI LAN/i.test(type) ? 'TH' : /SINGAPORE/i.test(type) ? 'SG' : 'VN';
    if (cc === 'VN' && HOLIDAY.test(date)) continue;
    const c = info.get(id) || {}, surcharge = Math.max(0, ...rows.map((r) => surchargeOf(r.surcharge)));
    const full = plain(rows[0].golfCourseName), slug = full.replace(/\([^)]*\)/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    for (const x of pick(rows, date)) {
      const ts = timesOf(x.r.time); if (!ts) { odd.add(`${full}: ${plain(x.r.time)}`); continue; }
      const course = (plain(x.r.dayOfWeek).match(/\b(CLASSIC|MASTER)\b/) || [])[1] || null;
      for (const t of ts) out.push({
        source: 'baygolf', country: cc, region: plain(rows[0].cityName) || c.city || '', courseId: String(id), courseName: full.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), courseNameFull: full, course,
        address: c.address || '', lat: c.lat || null, lng: c.lng || null, courseHoles: c.holes || null, imageUrl: c.image || null, playDate: date,
        teeFrom: t.from, teeTo: t.to, price: x.price, cur: cc === 'VN' ? 'VND' : cc === 'TH' ? 'THB' : 'SGD', rate: x.who, holes: 18, caddie: true, cart: true,
        minPlayers: /(from|>=|&gt;=)\s*2\s*pax/i.test(`${plain(x.r.dayOfWeek)} ${x.r.dayOfWeek}`) ? 2 : null, surcharge, intlFee: cc !== 'VN',
        meal: /include[sd]? (lunch )?meal|include lunch/i.test(plain(x.r.note)) && !(/weekday include/i.test(plain(x.r.note)) && /^(0|6)$/.test(String(new Date(`${date}T00:00:00Z`).getUTCDay()))),
        reserveUrl: `https://baygolf.vn/ko/san-golf/${slug}`, priceMonth: date.slice(0, 7), fetchedAt: new Date(now).toISOString(),
      });
    }
  }
  return { rows: out, odd: [...odd] };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const want = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!want.length || !want.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  const month = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7); // 베트남 시각 기준 이달
  const dates = want.filter((d) => d.startsWith(month));
  if (dates.length < want.length) console.log(`요금표가 ${month} 것이라 다른 달 날짜 ${want.length - dates.length}개는 받지 않아요.`);
  if (!dates.length) return;
  async function get(path) {
    let last = '';
    for (const wait of [0, 20000, 60000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      let r;
      try { r = await fetch(API + path, { headers: H, signal: AbortSignal.timeout(60000) }); } catch (e) { last = e.message; continue; }
      if (r.status === 403 || r.status === 429 || r.status === 401) throw new Error(`HTTP ${r.status} ${path}`); // 막으면 우회하지 않고 멈춥니다
      if (r.ok) return (await r.json()).data || [];
      last = `HTTP ${r.status}`;
    }
    throw new Error(`${last} ${path}`);
  }
  let data;
  try { data = await get('/v2/ServiceQuotation/service-quotation?dealId'); } catch (e) { console.log(`베이골프 수집 중단: ${e.message}`); return; }
  await new Promise((r) => setTimeout(r, 2000));
  const list = await get('/v1/Filter/golf-course').catch((e) => { console.log(`골프장 위치 못 받음: ${e.message}`); return []; });
  const info = new Map(list.map((c) => [c.golfCourseId, {
    address: plain(c.fullAddress), lat: c.latitude, lng: c.longitude, holes: c.numberOfHoles, city: plain(c.city?.cityName),
    image: c.golfCourseImages?.find((x) => x.image?.path)?.image.path || null,
  }]));
  await mkdir('data', { recursive: true });
  const odd = new Set();
  for (const d of dates) {
    const r = rowsOf(data, info, d); r.odd.forEach((x) => odd.add(x));
    await writeFile(`data/baygolf-${d}.json`, JSON.stringify(r.rows, null, 1));
    const by = {}; for (const x of r.rows) (by[x.country] ||= new Set()).add(x.courseId);
    console.log(`${d}: ${Object.entries(by).map(([k, v]) => `${k} ${v.size}곳`).join(' · ') || '0곳'}, ${r.rows.length}건`);
  }
  if (odd.size) console.log(`시간대 글자를 몰라 뺀 줄: ${[...odd].join(', ')}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
