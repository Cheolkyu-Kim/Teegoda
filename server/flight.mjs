// 패키지 원가계산기(/calc/) 항공 참고가: 아비아세일즈(Travelpayouts) Data API의 '최근 검색가'를 가는 편·오는 편 따로 받아 더합니다.
// - 직항을 먼저 찾고, 그 날 직항 가격이 없을 때만 경유 가격을 씁니다(경유 여부를 함께 돌려줘요).
// - 실시간 가격이 아니라 며칠 안에 누군가 검색했던 가격이라 실제와 10% 안팎 차이 날 수 있어요(2026-12-23 구글 플라이트 직항 비교: -7%·+10%·-4%).
// - 금액은 currency=krw 로 받고, 응답 통화가 krw 가 아니면 버립니다(통화 섞임 방지).
// - 토큰은 환경 변수 TRAVELPAYOUTS_TOKEN 으로만 받고 어디에도 출력하지 않아요.
const API = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates';
const cache = new Map();
const KEEP = 6 * 3600e3;
export const stats = { retry: 0, fail: 0 };

async function leg(origin, destination, date, direct) {
  const token = process.env.TRAVELPAYOUTS_TOKEN;
  if (!token) return null;
  const u = new URL(API);
  Object.entries({ origin, destination, departure_at: date, one_way: 'true', direct: String(direct), currency: 'krw', sorting: 'price', limit: '1', token })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  // 2027-01-02: 한꺼번에 많이 물으면 429(너무 많은 요청)가 와서 '가격 없음'으로 잘못 남았어요. 429·5xx·끊김은 잠깐 쉬고 두 번 더 물어요.
  let r = null;
  for (let i = 0; i < 3; i++) {
    r = await fetch(u, { signal: AbortSignal.timeout(10e3) }).catch(() => null);
    if (r && r.status !== 429 && r.status < 500) break;
    stats.retry++; if (i < 2) await new Promise((res) => setTimeout(res, 1500 * (i + 1) ** 2));
  }
  if (!r || !r.ok) { stats.fail++; return null; }
  const j = await r.json();
  if (!j.success || String(j.currency).toLowerCase() !== 'krw') return null;
  const d = (j.data || [])[0];
  if (!d || !(d.price > 0)) return null;
  return { price: Math.round(d.price), airline: d.airline || '', flight: `${d.airline || ''}${d.flight_number || ''}`, direct: !d.transfers, at: String(d.departure_at || '').slice(0, 16) };
}

const best = async (o, d, date) => (await leg(o, d, date, true)) || (await leg(o, d, date, false));

export async function flightQuote({ from = 'ICN', to, dep, ret }) {
  const ok = (a) => /^[A-Z]{3}$/.test(a), day = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (!ok(from) || !ok(to) || !day(dep) || !day(ret) || ret < dep) return { ok: false, reason: 'bad' };
  if (!process.env.TRAVELPAYOUTS_TOKEN) return { ok: false, reason: 'off' };
  const key = [from, to, dep, ret].join('|');
  const c = cache.get(key);
  if (c && Date.now() - c.t < KEEP) return c.v;
  const [out, back] = await Promise.all([best(from, to, dep), best(to, from, ret)]);
  const v = { ok: !!(out && back), out, back, total: out && back ? out.price + back.price : null, src: 'aviasales' };
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return v;
}
