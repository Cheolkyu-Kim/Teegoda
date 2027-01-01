// 고골프(web.gogolf.co.id, 인도네시아 StepAsia) 인도네시아·말레이시아·싱가포르·태국 골프장 날짜별 요금 수집기.
// robots.txt: "Crawling is allowed" 라고 적혀 있고 막은 주소가 없습니다(2027-01-01 확인).
// 이용약관에 자동 수집 금지 조항은 없고, 7.3조에 '개인 용도로만 이용' 조항이 있어요(자란골프와 같은 경우).
// 가격 비교 화면(/en/price/all)이 부르는 공개 조회 두 개를 그대로 읽습니다. 로그인·예약은 하지 않습니다.
//  1) /price/get_all_price      하루에 한 번: 모든 골프장의 오전·오후 1인 요금. player_type=Standard 가 외국인(일반) 요금이에요.
//     (발리·빈탄은 Domestic·KITAS Holder 요금이 따로 있어서 그건 읽지 않습니다.)
//  2) /course/get_prebooking_data 골프장마다 한 번: 티타임 시간대, 캐디 규칙·캐디피, 최소 인원, 예약 마감(며칠 전), 숙박객 전용 여부.
//     요금표에 없는 '9홀/18홀' 나뉜 골프장만 날짜마다 물어서 18홀 일반 요금을 읽습니다.
// 예약은 요청 방식이고 24시간 안에 확정돼요. 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/gogolf/fetch.mjs --dates "2027-01-16 2027-01-17" [--delay 1500] [--max-courses 10]
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const B = 'https://web.gogolf.co.id';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' };
const CC = { IDR: 'ID', MYR: 'MY', SGD: 'SG', THB: 'TH', VND: 'VN', PHP: 'PH' };
const clean = (s = '') => s.replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const num = (v) => Number(v) || 0;
const DAY = 86400000;

// 예약 화면의 캐디 표시 규칙(booking.js·예약 화면): 1 = 'Caddy fee is included', 0 = 고르면 캐디피(caddy_rate) 추가,
// 2 = 고르기, 3 = 'Caddy is not available'(인도네시아 화면에는 캐디 줄 자체가 없음), 4 = 캐디 'Yes' 고정.
// 포함이라고 화면에 적힌 것만 incl 로 두고, 적혀 있지 않은 것은 unknown 으로 남깁니다(추측하지 않음).
export function caddieOf(c, cc) {
  const m = num(c.caddy_mandatory), fee = num(c.caddy_rate);
  if (c.caddy_mandatory == null || c.caddy_mandatory === '') return { caddie: 'unknown', caddieFee: 0 }; // 값이 없으면 추측하지 않아요
  if (m === 1) return { caddie: 'incl', caddieFee: 0 };
  if (m === 4) return fee > 0 ? { caddie: 'req', caddieFee: fee } : { caddie: 'yes', caddieFee: 0 };
  if (m === 0 || m === 2) return { caddie: 'opt', caddieFee: fee };
  return { caddie: cc === 'ID' ? 'unknown' : 'none', caddieFee: 0 };
}
const isStd = (t) => /^\s*standard\b/i.test(t || '');
// 한 시간대 조건의 일반(Standard) 18홀 카트 포함 요금
export function stdPrice(c) {
  const l = (c?.price_list || []).filter((p) => isStd(p.type) && num(p.price_cart) > 0);
  const p = l.find((x) => /18\s*hole/i.test(x.type)) || l.find((x) => !/\d\s*hole/i.test(x.type));
  return p ? num(p.price_cart) : 0;
}
// 예약 조회 한 건 → 골프장 규칙. 시간대는 05~17시만(바탐 아일랜드는 00시부터 모든 시각이 나와요).
export function detailOf(j, cc) {
  const d = j?.prebooking?.data;
  if (!d?.conditionarr?.length) return null;
  const hours = (d.timearr || []).filter((t) => t.ttime >= '05:00' && t.ttime <= '17:00');
  const at = (t) => d.conditionarr[t?.condition || 0] || d.conditionarr[0];
  const part = (ok) => { const h = hours.filter(ok); return h.length ? { from: h[0].ttime, to: h[h.length - 1].ttime, price: stdPrice(at(h[0])), c: at(h[0]) } : null; };
  const c0 = d.conditionarr[0];
  const lead = d.max_book_date && d.date ? Math.round((Date.parse(d.date) - Date.parse(d.max_book_date)) / DAY) : 0;
  return {
    am: part((t) => t.ttime < '12:00'), pm: part((t) => t.ttime >= '12:00'), lead: Math.max(0, lead),
    split: d.conditionarr.some((c) => (c.price_list || []).some((p) => isStd(p.type) && /\d\s*hole/i.test(p.type))),
    ...caddieOf(c0, cc), guestOnly: d.conditionarr.every((c) => num(c.hotel_mandatory) === 1), insurance: num(c0.insurance_mandatory) === 1,
    oddCartFee: num(c0.add_cart) ? num(c0.add_cart_rate) : 0,
  };
}
// 요금표 한 줄 + 규칙 → 저장할 행(오전·오후 요금이 같으면 한 줄)
export function rowsOf(p, det, date, now = Date.now()) {
  const cc = CC[p.currency_code]; if (!cc) return [];
  const today = new Date(now + 9 * 3600000).toISOString().slice(0, 10);
  if (det && (Date.parse(date) - Date.parse(today)) / DAY < det.lead) return []; // 예약 마감이 지난 날짜
  const name = clean(p.gname), slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const mk = (price, h) => ({
    source: 'gogolf', country: cc, region: clean(p.area), courseId: p.gid, courseName: name, imageUrl: p.image || null, playDate: date,
    teeFrom: h?.from || null, teeTo: h?.to || null, price, cur: p.currency_code, holes: /9\s*-?\s*holes?\b/i.test(name) ? 9 : 18,
    playerType: 'Standard', cart: true, caddie: det?.caddie || 'unknown', caddieFee: det?.caddieFee || 0,
    minPlayers: num(h?.c?.min_number) || null, maxPlayers: num(h?.c?.max_number) || null, guestOnly: !!det?.guestOnly, insurance: !!det?.insurance, oddCartFee: det?.oddCartFee || 0,
    reserveUrl: `${B}/course/booking/${p.gid}/${slug}?date=${date}`, fetchedAt: new Date(now).toISOString(),
  });
  const am = num(p.am_cart), pm = num(p.pm_cart), A = det?.am, P = det?.pm, out = [];
  if (am > 0 && am === pm && (!det || (A && P && num(A.c.min_number) === num(P.c.min_number)))) return [mk(am, A ? { ...A, to: P.to } : null)];
  if (am > 0 && (!det || A)) out.push(mk(am, A || { from: '06:00', to: '11:00' }));
  if (pm > 0 && (!det || P)) out.push(mk(pm, P || { from: '12:00', to: '14:00' }));
  return out;
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
  const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
  if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
  const delay = Math.max(1000, Number(args.delay ?? 1500)), max = Number(args['max-courses'] ?? Infinity);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  class Blocked extends Error {}
  async function post(path, body) {
    let last = '';
    for (const wait of [0, 20000, 60000]) {
      if (wait) await sleep(wait);
      await sleep(delay);
      let r;
      try { r = await fetch(B + path, { method: 'POST', headers: H, body: new URLSearchParams(body).toString(), signal: AbortSignal.timeout(60000) }); } catch (e) { last = e.message; continue; }
      if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${path}`);
      if (r.ok) { try { return JSON.parse(await r.text()); } catch { last = '응답이 JSON 이 아님'; continue; } }
      last = `HTTP ${r.status}`;
    }
    throw new Error(`${last} ${path}`);
  }
  const byDate = new Map(), det = new Map(), list = new Map();
  let stopped = null, diff = 0, seen = 0;
  const detail = async (gid, cc, date) => detailOf(await post('/course/get_prebooking_data', { date, gid, lang: 'en', access_token: 'false' }), cc);
  try {
    for (const date of dates) {
      const j = await post('/price/get_all_price', { date, player_type: 'Standard', cart: 'Yes', lang: 'en', app_country: '' }).catch((e) => { if (e instanceof Blocked) throw e; console.log(`${date} 요금표 실패: ${e.message}`); return null; });
      const ps = (j?.price_compare?.data || []).flatMap((a) => (a.price_list || []).map((p) => ({ ...p, area: a.area_name }))).filter((p) => CC[p.currency_code]).slice(0, max);
      byDate.set(date, ps);
      for (const p of ps) if (!list.has(p.gid)) list.set(p.gid, p);
    }
    // 규칙 확인은 받을 날짜 가운데쯤의 하루로 한 번만 묻습니다(가까운 날짜는 예약이 마감됐을 수 있어요).
    const mid = dates[Math.floor(dates.length / 2)], midP = new Map((byDate.get(mid) || []).map((p) => [p.gid, p]));
    for (const [gid, p] of list) {
      const cc = CC[p.currency_code];
      const d = await detail(gid, cc, mid).catch((e) => { if (e instanceof Blocked) throw e; console.log(`규칙 확인 실패 ${p.gname}: ${e.message}`); return null; });
      if (!d) continue;
      det.set(gid, d);
      const m = midP.get(gid);
      for (const [a, b] of [[num(m?.am_cart), d.am?.price], [num(m?.pm_cart), d.pm?.price]]) if (a > 0 && b > 0) { seen++; if (a !== b) { diff++; if (diff <= 15) console.log(`요금표와 예약 화면이 다름 ${clean(p.gname)} ${mid}: ${a} / ${b}`); } }
      if (d.split) for (const date of dates) { // 9홀·18홀 요금이 나뉜 곳: 요금표에는 0 으로 나와서 날짜마다 18홀 요금을 읽어요.
        const x = date === mid ? d : await detail(gid, cc, date).catch((e) => { if (e instanceof Blocked) throw e; return null; });
        const q = (byDate.get(date) || []).find((y) => y.gid === gid);
        if (x && q) { q.am_cart = x.am?.price || 0; q.pm_cart = x.pm?.price || 0; }
      }
    }
  } catch (e) { stopped = e.message; console.log(`고골프 수집 중단: ${stopped}`); }
  await mkdir('data', { recursive: true });
  for (const date of dates) {
    const rows = (byDate.get(date) || []).flatMap((p) => rowsOf(p, det.get(p.gid), date));
    await writeFile(`data/gogolf-${date}.json`, JSON.stringify(rows, null, 1));
    const by = {}; for (const r of rows) (by[r.country] ||= new Set()).add(r.courseId);
    console.log(`${date}: ${Object.entries(by).map(([k, v]) => `${k} ${v.size}곳`).join(' · ') || '0곳'}, ${rows.length}건${stopped ? ' (중단됨)' : ''}`);
  }
  const cad = {}; for (const [g, d] of det) { const k = `${CC[list.get(g).currency_code]} ${d.caddie}${d.caddieFee ? '+요금' : ''}`; cad[k] = (cad[k] || 0) + 1; }
  console.log(`골프장 ${list.size}곳, 규칙 확인 ${det.size}곳 · 캐디 ${JSON.stringify(cad)} · 숙박객 전용 ${[...det.values()].filter((d) => d.guestOnly).length}곳 · 예약 화면과 금액 비교 ${seen}건 중 다름 ${diff}건`);
  if (stopped) process.exitCode = 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
