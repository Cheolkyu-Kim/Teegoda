// 해 지기 전에 18홀을 끝낼 수 있는 티타임인지 봅니다(사용자 요청 2026-12-24: "사람들이 칠 수 있는 시간으로").
// - 일몰: 골프장 좌표(없으면 날씨용 대략 위치)와 날짜로 NOAA 태양 계산식으로 구한 그 나라 시계 기준 시각.
// - 18홀 시간: 4시간 30분(ROUND_MIN). R&A 'Pace of Play Manual'이 4인 1조 18홀 목표로 드는 4시간 안팎에
//   캐디·카트가 붙는 아시아 골프장의 평소 진행을 더한 값이에요. 출발이 '일몰 - 4시간 30분'보다 늦으면 늦은 티타임(dk)입니다.
// - 야간 조명: 예약처가 플랜에 ナイター·야간·night 를 적었거나, 그 골프장이 그날 해가 진 뒤 출발하는 티타임을 판다면
//   (조명 없이는 칠 수 없는 시간이라) 조명이 있는 곳으로 보고 늦은 티타임으로 치지 않아요.
export const ROUND_MIN = 270;
export const LIT_MIN = 0;
const TZ = { KR: 'Asia/Seoul', JP: 'Asia/Tokyo', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', CN: 'Asia/Shanghai', TW: 'Asia/Taipei', MY: 'Asia/Kuala_Lumpur', SG: 'Asia/Singapore', PH: 'Asia/Manila', KH: 'Asia/Phnom_Penh', LA: 'Asia/Vientiane', MM: 'Asia/Yangon', AE: 'Asia/Dubai', OM: 'Asia/Muscat', GU: 'Pacific/Guam', MP: 'Pacific/Saipan', LK: 'Asia/Colombo', MU: 'Indian/Mauritius', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau', NZ: 'Pacific/Auckland', GB: 'Europe/London', SA: 'Asia/Riyadh', IN: 'Asia/Kolkata' };
export function tzOf(country, lat, lng) {
  if (TZ[country]) return TZ[country];
  if (country === 'ID') return lng < 114.6 ? 'Asia/Jakarta' : lng < 127 ? 'Asia/Makassar' : 'Asia/Jayapura';
  if (country === 'AU') return lng < 129 ? 'Australia/Perth' : lng < 141 ? (lat > -26 ? 'Australia/Darwin' : 'Australia/Adelaide') : lat > -29 ? 'Australia/Brisbane' : 'Australia/Sydney';
  if (country === 'US' && lng < -154) return 'Pacific/Honolulu';
  return null; // 시간대를 확실히 모르는 나라는 판단하지 않아요.
}
function offsetMin(tz, date) {
  const d = new Date(`${date}T12:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - d.getTime()) / 60000;
}
// NOAA 일몰(시각, 분 단위, 그 나라 시계). 극지방처럼 해가 안 지면 null.
export function sunsetMin(lat, lng, date, tz) {
  const rad = Math.PI / 180;
  const day = (Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - Date.UTC(+date.slice(0, 4), 0, 0)) / 864e5;
  const g = (2 * Math.PI / 365) * (day - 1 + (18 - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec);
  if (cosH < -1 || cosH > 1) return null;
  const ha = Math.acos(cosH) / rad;
  const utc = 720 - 4 * (lng - ha) - eq;
  return Math.round(utc + offsetMin(tz, date));
}
// 티타임 출발 시각(분). '06:00~14:00'(시간 범위)·'08:30,09:52'(여러 개)는 가장 이른 시각, '10時台'는 10:00.
export function startMin(t) {
  if (!t) return null;
  const s = String(t).normalize('NFKC');
  const all = [...s.matchAll(/(\d{1,2}):(\d{2})|(\d{1,2})時/g)].map((m) => (m[3] != null ? +m[3] * 60 : +m[1] * 60 + +m[2]));
  return all.length ? Math.min(...all) : null;
}
const LIT_RE = /ナイター|ナイト|夜間|야간|나이트|night|floodlit|lighted|照明/i;
// 골프장 하나의 그날 티타임들에 dk(늦은 티타임) 표시. 위치(lat, lng)와 시간대를 모르면 아무것도 안 해요.
export function markLate(offers, { country, lat, lng, date }) {
  if (!(lat != null && lng != null)) return 0;
  const tz = tzOf(country, lat, lng);
  if (!tz) return 0;
  const ss = sunsetMin(lat, lng, date, tz);
  if (ss == null) return 0;
  const lit = offers.some((o) => LIT_RE.test(`${o.plan || ''} ${o.planJa || ''} ${o.note || ''}`) || (startMin(o.time) ?? 0) >= ss - LIT_MIN);
  let n = 0;
  for (const o of offers) {
    const st = startMin(o.time);
    if (!lit && st != null && st > ss - ROUND_MIN) { o.dk = 1; n++; } else delete o.dk;
  }
  return n;
}
