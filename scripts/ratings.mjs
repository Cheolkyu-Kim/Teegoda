// 티고다 평점: 여러 예약처 평점을 하나로 섞습니다.
//
// 1) 출처별 습관 맞추기: 예약처마다 평균 점수가 달라요(예: 바이골프 4.4, 라쿠텐 GORA 4.1, 자란골프 3.9).
//    그대로 섞으면 후하게 주는 출처가 있는 골프장이 유리해서, 출처 평균과 전체 평균의 차이만큼 빼고 더합니다.
// 2) 리뷰 수만큼 믿기(베이즈 평균): 리뷰 수 n 으로 가중 평균하고, 그 나라 평균 점수를 리뷰 M개만큼 더해 섞습니다.
//    리뷰 1개짜리 5점이 리뷰 1,000개짜리 4.8점을 앞서지 못해요. 리뷰 수를 안 주는 출처는 UNKNOWN_N 개로 봅니다.
// 3) 리뷰가 MIN_N 개보다 적으면 점수를 숨깁니다(출처별 내역은 남김).
// 결과: 골프장마다 rating(5점, 정렬용), score(10점, 화면 표시), ratingCount(리뷰 합계), rsrc(출처별 원래 점수)를 붙이고,
// 평점 API(days/ratings.json)로 쓸 객체를 돌려줍니다.
//
// 구글·트립어드바이저 평점은 섞지 않습니다: 두 곳 다 평점을 저장하거나 다른 데이터와 섞는 걸 약관으로 막아요.
// 티스캐너·카카오골프예약 평점은 약관·차단 문제로 쓰지 않습니다(EXCLUDE).

export const M = 10;
export const MIN_N = 5;
export const UNKNOWN_N = 5;
const EXCLUDE = new Set(['티스캐너', '카카오골프예약']);
const r2 = (v) => Math.round(v * 100) / 100;

export function blendRatings(courses) {
  // 같은 골프장(id)은 날짜가 달라도 한 번만 셉니다.
  const byId = new Map();
  for (const c of courses) {
    const src = (c.rsrc || []).filter((x) => x.r > 0 && x.r <= 5 && !EXCLUDE.has(x.s));
    c.rsrc = src;
    if (!src.length) continue;
    const prev = byId.get(c.id);
    if (!prev) { byId.set(c.id, { c, src: new Map(src.map((x) => [x.s, x])) }); continue; }
    for (const x of src) if (!prev.src.has(x.s) || (x.n || 0) > (prev.src.get(x.s).n || 0)) prev.src.set(x.s, x);
  }
  // 1) 출처 평균(골프장마다 1표)과 전체 평균
  const sum = new Map();
  for (const { src } of byId.values()) for (const x of src.values()) { const a = sum.get(x.s) || [0, 0]; a[0] += x.r; a[1]++; sum.set(x.s, a); }
  const all = [...sum.values()].reduce((a, [t, k]) => [a[0] + t, a[1] + k], [0, 0]);
  const mu = all[1] ? all[0] / all[1] : 0;
  // 출처에 골프장이 너무 적으면(20곳 미만) 평균이 흔들려서 맞추지 않습니다.
  const shift = new Map([...sum].map(([s, [t, k]]) => [s, k >= 20 ? t / k - mu : 0]));
  const adj = (x) => Math.max(1, Math.min(5, x.r - (shift.get(x.s) || 0)));
  const nOf = (x) => (x.n > 0 ? x.n : UNKNOWN_N);
  // 2) 나라 평균(맞춘 점수, 골프장마다 1표)
  const ctry = new Map();
  for (const { c, src } of byId.values()) {
    const xs = [...src.values()];
    const v = xs.reduce((a, x) => a + adj(x) * nOf(x), 0) / xs.reduce((a, x) => a + nOf(x), 0);
    const a = ctry.get(c.country) || [0, 0]; a[0] += v; a[1]++; ctry.set(c.country, a);
  }
  const prior = (cc) => { const a = ctry.get(cc); return a && a[1] >= 10 ? a[0] / a[1] : mu; };
  // 3) 골프장 점수
  const out = {};
  const result = new Map();
  let shown = 0, hidden = 0;
  for (const [id, { c, src }] of byId) {
    const xs = [...src.values()];
    const n = xs.reduce((a, x) => a + nOf(x), 0);
    const known = xs.reduce((a, x) => a + (x.n || 0), 0);
    const C = prior(c.country);
    const v = (xs.reduce((a, x) => a + adj(x) * nOf(x), 0) + M * C) / (n + M);
    const ok = n >= MIN_N;
    ok ? shown++ : hidden++;
    const rsrc = xs.map((x) => ({ s: x.s, r: x.r, ...(x.n ? { n: x.n } : {}) })).sort((a, b) => (b.n || 0) - (a.n || 0));
    result.set(id, { ok, rating: r2(v), score: Math.round(v * 20) / 10, ratingCount: known, rsrc });
    out[id] = { name: c.name, country: c.country, ...(ok ? { score: Math.round(v * 20) / 10 } : {}), reviews: known, sources: rsrc };
  }
  for (const c of courses) {
    delete c.rating; delete c.ratingCount; delete c.score;
    const r = result.get(c.id);
    if (!r) { delete c.rsrc; continue; }
    c.rsrc = r.rsrc;
    if (r.ratingCount) c.ratingCount = r.ratingCount;
    if (r.ok) { c.rating = r.rating; c.score = r.score; }
  }
  return {
    updated: new Date().toISOString(),
    scale: 10,
    method: { prior: M, minReviews: MIN_N, unknownCount: UNKNOWN_N, note: '출처별 평균 차이를 맞춘 뒤 리뷰 수로 가중하고, 나라 평균을 리뷰 10개만큼 섞은 베이즈 평균(5점 → 10점 환산)' },
    sourceMean: Object.fromEntries([...sum].map(([s, [t, k]]) => [s, r2(t / k)])),
    countryMean: Object.fromEntries([...ctry].map(([cc, [t, k]]) => [cc, r2(t / k)])),
    stats: { shown, hidden },
    courses: out,
  };
}
