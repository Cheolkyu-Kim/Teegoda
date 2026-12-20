// 해외 골프장 가격 기준 통일(사용자 요청 2026-12-08): 비교하는 모든 가격을 '캐디·카트 포함 1인'으로 맞춥니다.
// 예약처가 캐디피·카트비를 따로 받는 가격에는 티고다가 조사한 요금(collectors/fees/overseas-fees.json,
// 또는 같은 골프장의 다른 예약처가 밝힌 캐디피·카트비)을 더하고, 더한 항목은 ct(캐디)·kt(카트) 표시를 남겨요.
// 더할 요금을 모르면 nb(기준 다름) 표시를 남겨 최저가·순위에서 뒤로 보냅니다(사이트가 표시만 하고 최저가로 고르지 않아요).
//
// 가격 필드: price 그린피, tot 1인 포함가, xc 캐디피(1인), xk 카트비(1인), ko 선택 카트비(1인),
//   ci/ki 예약처 가격에 캐디/카트 포함, co/cx 캐디 선택/필수인데 금액 모름, kop/kx 카트 선택/필수인데 금액 모름.

const KR_JP = new Set(['KR', 'JP']);
const mode = (vals) => {
  const n = new Map();
  for (const v of vals) if (v > 0) n.set(v, (n.get(v) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
};

// 골프장 카드 하나의 통화별 캐디피·카트비 참고값. 조사한 요금표를 먼저 쓰고, 없으면 예약처가 밝힌 금액 중 가장 흔한 값.
function refsOf(c, fees) {
  const ids = String(c.id).split('+');
  const out = {};
  const at = (cur) => (out[cur] ||= { cad: null, cart: null, cadSrc: '', cartSrc: '', cadNone: false, cartNone: false });
  for (const id of ids) {
    const f = fees[id];
    if (!f || f.confidence === 'unverified' || !f.cur) continue;
    const r = at(f.cur);
    if (f.caddie?.fee > 0 && r.cad == null) Object.assign(r, { cad: f.caddie.fee, cadSrc: 'table' });
    if (f.cart?.fee > 0 && r.cart == null) Object.assign(r, { cart: f.cart.fee, cartSrc: 'table' });
    if (f.caddie?.mode === 'none') r.cadNone = true;
    if (f.cart?.mode === 'none') r.cartNone = true;
  }
  const curs = new Set(c.offers.map((o) => o.cur));
  for (const cur of curs) {
    const r = at(cur), os = c.offers.filter((o) => o.cur === cur && !o.kt && !o.ct);
    if (r.cad == null) { const v = mode(os.map((o) => o.xc)); if (v) Object.assign(r, { cad: v, cadSrc: 'offer' }); }
    if (r.cart == null) { const v = mode(os.flatMap((o) => [o.xk, o.ko])); if (v) Object.assign(r, { cart: v, cartSrc: 'offer' }); }
  }
  return out;
}

export function unifyBasis(courses, fees = {}) {
  const stat = { cards: 0, offers: 0, addCart: 0, addCad: 0, nb: 0, nbNoTot: 0, allIn: 0, bySite: {} };
  const bump = (site, k) => { const s = (stat.bySite[site] ||= {}); s[k] = (s[k] || 0) + 1; };
  for (const c of courses) {
    if (KR_JP.has(c.country) || !c.offers?.length) continue;
    stat.cards++;
    const refs = refsOf(c, fees);
    // 이 골프장을 비교하는 기준: 어느 예약처라도 캐디·카트를 포함하거나 금액을 밝혔으면 그 항목은 기준에 들어가요.
    const wantCart = c.offers.some((o) => o.ki || o.xk > 0 || o.ko > 0);
    const wantCad = c.offers.some((o) => o.ci || o.xc > 0 || o.cx);
    for (const o of c.offers) {
      if (!(o.price > 0)) continue;
      stat.offers++;
      const r = refs[o.cur] || {};
      if (o.tot == null) {
        // 그린피만 받은 가격(포함 여부를 모름)은 조사 요금이 둘 다 있을 때만 맞춥니다. 예약처가 포함 여부를 알려 주지 않으면
        // 이미 포함된 가격일 수도 있어 더하지 않아요(추측 금지). 그런 가격은 기준 다름으로 남깁니다.
        o.nb = 1; stat.nb++; stat.nbNoTot++; bump(o.site, 'nb-그린피만'); continue;
      }
      // 선택 카트비를 아는 가격(ko)은 카트를 타는 금액으로 맞춥니다(걸어서 치는 금액은 따로 보여 줘요).
      const hasCart = o.ki || o.xk > 0 || o.ko > 0;
      if (!hasCart && (wantCart || o.kx) && !r.cartNone) {
        if (r.cart > 0) { o.tot += r.cart; o.xk = r.cart; o.kt = r.cartSrc === 'table' ? 2 : 1; delete o.kop; delete o.kx; stat.addCart++; bump(o.site, '카트 더함'); }
        else { o.nb = 1; }
      }
      const hasCad = o.ci || o.xc > 0;
      if (!hasCad && (wantCad || o.cx) && !r.cadNone) {
        if (r.cad > 0) { o.tot += r.cad; o.xc = r.cad; o.ct = r.cadSrc === 'table' ? 2 : 1; delete o.co; delete o.cx; stat.addCad++; bump(o.site, '캐디 더함'); }
        else if (o.cx || wantCad) { o.nb = 1; }
      }
      if (o.nb) { stat.nb++; bump(o.site, 'nb'); }
      else if (o.ci && o.ki) { stat.allIn++; bump(o.site, '모두 포함'); }
      else bump(o.site, '같은 기준');
      o.tot = Math.round(o.tot * 100) / 100;
    }
  }
  return stat;
}

// 빌드 검사: 해외 골프장의 비교 가격은 캐디·카트 기준이 분명하거나(nb 아님) nb 표시가 있어야 해요.
// 새 예약처가 그린피만 넣거나 카트 선택 가격을 넣어도, 표시 없이 최저가 경쟁에 들어가면 빌드를 멈춥니다.
// 조사한 요금표에 '캐디 없음'·'카트 없음'인 골프장은 unifyBasis 처럼 그 항목을 따지지 않아요
// (2026-12-17: 달릿 베이는 요금표상 캐디 없음인데, 바이골프에 캐디 포함 상품이 하나 생겨 검사만 실패하고 사이트 올리기가 멈춤).
export function checkBasis(courses, fees = {}) {
  const bad = [];
  for (const c of courses) {
    if (KR_JP.has(c.country)) continue;
    const refs = refsOf(c, fees);
    const wantCart = c.offers.some((o) => o.ki || o.xk > 0 || o.ko > 0);
    const wantCad = c.offers.some((o) => o.ci || o.xc > 0);
    for (const o of c.offers) {
      if (o.nb || !(o.price > 0)) continue;
      const r = refs[o.cur] || {};
      const why = o.tot == null ? '포함가 없음' : o.kx ? '카트비 모름' : o.cx ? '캐디피 모름'
        : wantCart && !r.cartNone && !(o.ki || o.xk > 0 || o.ko > 0) ? '다른 예약처는 카트 포함' : wantCad && !r.cadNone && !(o.ci || o.xc > 0) ? '다른 예약처는 캐디 포함' : '';
      if (why) bad.push(`${c.country} ${c.name} · ${o.site} ${o.price} ${o.cur}: ${why}`);
    }
  }
  return bad;
}
