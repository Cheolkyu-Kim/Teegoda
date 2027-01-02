// 원가계산기 알파: 골프 패키지 모아보기(list.html). 티고다 메인 화면과 같은 모양이에요(2026-12-24 사용자 요청).
//  첫 화면: 국가·출발월·일정으로 패키지 검색 → 그 아래 추천 패키지 → "여기 없는 상품은 링크 넣기"(계산기로 이동).
//  검색 결과: 여행사별 패키지 카드. 상품가 + 현지에서 따로 내는 비용 = 1인 총액, 같은 조건 상품끼리 총액 순위.
//  원칙: 읽은 금액만 더해요. 못 읽은 건 '미확인'. 차이를 여행사 마진이라고 부르지 않아요. 통화는 모두 원화로 바꾼 뒤 비교해요.
// 사용: node scripts/build-pkg-list.mjs <packages.json> <출력 폴더> <사이트 일자 파일(real-YYYY-MM-DD.json, 환율)>
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { localTotal } from '../collectors/packages/localfee.mjs';

const [src, out, dayFile] = process.argv.slice(2);
let FX = {}; try { FX = JSON.parse(readFileSync(dayFile, 'utf8')).fx || {}; } catch {}
let j = { items: [], sellers: {} }; try { j = JSON.parse(readFileSync(src, 'utf8')); } catch {}
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ORDER = ['일본', '태국', '베트남', '필리핀', '중국·홍콩·마카오', '대만', '말레이시아', '라오스', '캄보디아', '인도네시아·싱가포르', '괌·사이판', '하와이·미주', '호주·뉴질랜드', '유럽·중동', '기타'];
const KN = { caddie: '캐디피', cart: '카트비', tip: '캐디팁', transfer: '미팅·샌딩비', guide: '기사·가이드 경비' };
// 카드 사진: 상품에 적힌 골프장 중 티고다 가격표에 사진이 있는 첫 곳(2026-12-25 사용자: 호텔·골프장 이미지를 간단히).
// 호텔 사진은 아직 가져올 곳이 없어요(아고다 제휴 승인 후). 참고 이미지(stock)는 쓰지 않아요.
const IMG = new Map();
try {
  const dd = dayFile ? dirname(dayFile) : null;
  for (const f of dd ? readdirSync(dd).filter((n) => /^real-.*\.json$/.test(n)) : []) {
    let d; try { d = JSON.parse(readFileSync(join(dd, f), 'utf8')); } catch { continue; }
    for (const c of d.courses || []) if (c.image && !c.imgRef) { for (const k of [c.id, ...String(c.id).split('+'), c.name]) if (k && !IMG.has(k)) IMG.set(k, c.image); }
  }
} catch {}
// 이동비 추정(2027-01-01): 그랩·렌트는 공개 요금표가 없어 금액을 확인할 수 없어요. 공식 요금이 있는 방콕 택시 미터로만 추정해요.
//  요금표: 태국 정부 thailand.go.th (2023-01-13 시행, 방콕 등록 택시) 첫 1km 40바트, 1–10km 6.5, 10–20 7, 20–40 8, 40–60 8.5, 60–80 9, 80km~ 10.5바트/km, 공항 출발 +50바트.
//  거리: 직선거리 × 1.3(도로 보정). 막힘(분당 3바트)·톨비는 빼고 계산해요. 방콕 시내 숙박, 상품 골프장 좌표가 있을 때만(지역 추정은 안 해요).
const LL = new Map(), DT = new Map();
try { for (const fn of readdirSync(dirname(dayFile)).filter((n) => /^real-.*\.json$/.test(n))) { const d = JSON.parse(readFileSync(join(dirname(dayFile), fn), 'utf8')); for (const c of d.courses || []) if (c.ll && c.area === '태국 > 방콕') for (const k of [c.id, ...String(c.id).split('+')]) if (k && !LL.has(k)) LL.set(k, c.ll); for (const c of d.courses || []) if (c.area === '태국 > 방콕' && Array.isArray(c.dt)) { const m = (c.dt.find((v) => v[0] === '방콕') || [])[1]; if (m) for (const k of [c.id, ...String(c.id).split('+')]) if (k && !DT.has(k)) DT.set(k, m); } } } catch {}
// 호치민(2027-01-01, 코디네이터 결정): 공식 요금표가 없어 실제 차량 호출 이용 2건(2026년 12월 말, 골프장 구간, 시간대·차종 모름)으로 추정해요.
//  시내→베트남CC 약 17.4km 265,200동(15,240동/km), 하모니 골프 파크→시내 약 37km+경유 514,800동(약 13,900동/km 이하). 표본이 적어 km당 12,000~18,000동으로 넉넉히 잡아요.
//  거리: 1군 기준 직선거리 × 1.5(두 표본 실측 거리/직선거리 1.4~1.6). '호치민'에서 차로 시간이 있는 골프장만. 공항 이동은 넣지 않아요. 다른 도시(하노이·다낭 등)에는 쓰지 않아요.
const HLL = new Map();
try { for (const fn of readdirSync(dirname(dayFile)).filter((n) => /^real-.*\.json$/.test(n))) { const d = JSON.parse(readFileSync(join(dirname(dayFile), fn), 'utf8')); for (const c of d.courses || []) if (c.ll && /^베트남 > 호치민/.test(c.area || '') && Array.isArray(c.dt) && c.dt[0] && c.dt[0][0] === '호치민') for (const k of [c.id, ...String(c.id).split('+')]) if (k && !HLL.has(k)) HLL.set(k, c.ll); } } catch {}
const HCM_C = [10.7769, 106.7009];
const OUT_HCM = /(붕따우|푸꾸옥|판티엣|무이네|달랏|호짬|나트랑|냐짱|다낭|하노이|껀터|메콩)/;
const hcmOf = (x) => { const f = x.facts; if (x.country !== '베트남' || !f || !/(호치민|사이공)/.test(x.title) || OUT_HCM.test(x.title + ' ' + (f.hotel || []).join(' ')) || !(x.rounds && x.rounds.rounds)) return null;
  const ll = (f.golfIds || []).map((id) => [id, ...String(id).split('+')].map((k) => HLL.get(k)).find(Boolean)).filter(Boolean); if (!ll.length) return null;
  const gk = ll.reduce((s, p) => s + hav(HCM_C, p) * 1.5, 0) / ll.length; const km = x.rounds.rounds * 2 * gk; const fx = FX.vndKrw; if (!(fx > 0)) return null;
  return { vnd: Math.round(km * 12000 / 1000) * 1000, vndHi: Math.round(km * 18000 / 1000) * 1000, krw: Math.round(km * 12000 * fx / 1000) * 1000, krwHi: Math.round(km * 18000 * fx / 1000) * 1000, gk: Math.round(gk), n: x.rounds.rounds }; };
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const meter = (km) => { let f = 40, d = Math.max(0, km - 1); for (const [w, r] of [[9, 6.5], [10, 7], [20, 8], [20, 8.5], [20, 9], [1e9, 10.5]]) { const u = Math.min(d, w); f += u * r; d -= u; if (d <= 0) break; } return f; };
const BKK_AP = [13.69, 100.7501], BKK_C = [13.7466, 100.5347];
const OUT_BKK = /(파타야|아유타야|카오야이|후아힌|깐짜나부리|칸차나부리|치앙마이|치앙라이|푸켓|사무이|라용|나콘|우돈|수코타이)/;
const taxiOf = (x) => { const f = x.facts; if (x.country !== '태국' || !f || !/방콕/.test(x.title) || OUT_BKK.test(x.title + ' ' + (f.hotel || []).join(' ')) || !(x.rounds && x.rounds.rounds)) return null;
  const ll = (f.golfIds || []).map((id) => [id, ...String(id).split('+')].map((k) => LL.get(k)).find(Boolean)).filter(Boolean); if (!ll.length) return null;
  const road = (a, b) => hav(a, b) * 1.3; const ap = road(BKK_AP, BKK_C); const gk = ll.reduce((s, p) => s + road(BKK_C, p), 0) / ll.length;
  const thb = meter(ap) + 50 + meter(ap) + x.rounds.rounds * 2 * meter(gk); const fx = FX.thbKrw; if (!(fx > 0)) return null;
  // 범위의 위쪽: 가는 시간의 절반을 막힌 길(시속 6km 이하, 공식 대기 요금 분당 3바트)로 잡아 더해요. 가는 시간은 티고다 '도심에서 차로' 추정(없으면 시속 40km로 계산). 톨비는 구간마다 달라 빼요.
  const mins = (f.golfIds || []).map((id) => [id, ...String(id).split('+')].map((k) => DT.get(k)).find(Boolean)).filter(Boolean);
  const gmin = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : gk / 40 * 60; const apmin = ap / 40 * 60;
  const hi = thb + 3 * 0.5 * (2 * apmin + x.rounds.rounds * 2 * gmin);
  return { thb: Math.round(thb / 10) * 10, thbHi: Math.round(hi / 10) * 10, krw: Math.round(thb * fx / 1000) * 1000, krwHi: Math.round(hi * fx / 1000) * 1000, ap: Math.round(ap), gk: Math.round(gk), gmin: Math.round(gmin) }; };
const imgOf = (f) => { if (!f) return null; for (const id of f.golfIds || []) { for (const k of [id, ...String(id).split('+')]) if (IMG.has(k)) return [IMG.get(k), (f.golf || [])[(f.golfIds || []).indexOf(id)] || '']; } for (const n of f.golf || []) if (IMG.has(n)) return [IMG.get(n), n]; return null; };
const kn = (k) => k.split('+').map((x) => KN[x] || x).join('·');
const CS = { USD: '$', THB: '바트', CNY: '위안', PHP: '페소', VND: '동', JPY: '엔', MYR: '링깃', TWD: '대만달러', KRW: '원' };
const amt = (f) => (f.cur === 'USD' ? '$' + f.n : f.n.toLocaleString('ko-KR') + (CS[f.cur] || ' ' + f.cur));
const r1k = (n) => Math.round(n / 1000) * 1000;

// 2027-01-02 사용자: 꼭 내는 현지 비용은 금액이 안 적혀 있어도 총액에 넣어야 해요. 금액이 없는 비용은 같은 나라 다른 여행사 상품 설명에 적힌 금액의 중간값으로 추정하고 '추정'이라고 적어요.
const EST = {};
// 호텔(Xotelo, 달러·세금 전 2인 1실 1박) → 1인 원화. 세금·봉사료는 나라별로 아고다 실제 화면 1곳에서 잰 비율만 써요(2027-01-02 태국: 샹그릴라 치앙마이 305,393 → 362,501원 = 1.187). 없는 나라는 세금 전 그대로 두고 '세금 별도'로 표시.
// 2027-01-02 사용자가 나라마다 아고다 화면 1곳(1/15~16, 2인 1실)을 캡처해 줬어요. 같은 호텔에서 요금이 여럿이면 가장 높은 비율을 써요(직접 예약이 싸 보이지 않게).
const HTAX = {
  '태국': { r: 1.187, src: '아고다 화면 1곳(샹그릴라 치앙마이, 1/2 조회) 기준' },
  '베트남': { r: 1.155, src: '아고다 화면 1곳(빈펄 리조트 앤 스파 나트랑 베이, 1/2 조회) 기준' },
  '일본': { r: 1.232, src: '아고다 화면 1곳(하카타 엑셀 호텔 도큐, 1/2 조회) 기준' },
  '필리핀': { r: 1.12, src: '아고다 화면 1곳(솔레아 막탄, 1/2 조회) 기준' },
  '말레이시아': { r: 1.094, src: '아고다 화면 1곳(샹그릴라 라사리아, 1/2 조회) 기준' },
  '괌·사이판': { r: 1.116, src: '아고다 화면 1곳(힐튼 괌, 1/2 조회) 기준' },
  '중국·홍콩·마카오': { r: 1.166, src: '아고다 화면 1곳(샤먼 메리어트, 1/2 조회) 기준' },
  '인도네시아·싱가포르': { r: 1.21, src: '아고다 화면 1곳(아스톤 바탐, 1/2 조회) 기준' },
  '라오스': { r: 1.21, src: '아고다 화면 1곳(무엉탄 럭셔리 비엔티안, 1/2 조회) 기준' },
  '캄보디아': { r: 1.246, src: '아고다 화면 1곳(로열 앙코르, 1/2 조회) 기준' },
  '대만': { r: 1.155, src: '아고다 화면 1곳(한시엔, 1/2 조회) 기준' },
};
function hotelKrw(x) { if (!x.diy) return null; const usd = FX.krw?.USD; const o = {};
  for (const [m, y] of Object.entries(x.diy)) { o[m] = { ...y }; const h = y.hotel; if (!h || !(usd > 0)) { delete o[m].hotel; continue; }
    const t = HTAX[x.country]; const nights = x.nights || y.nights;
    o[m].hotel = { krw: r1k(h.usd * usd * (t ? t.r : 1) / 2 * nights), usd: h.usd, src: h.agoda ? '아고다' : h.src, ag: h.agoda, tax: !!t, tsrc: t ? t.src : '', qd: h.qd, ci: h.ci, co: h.co, name: h.name }; }
  return o; }
{ const acc = {}; for (const x of j.items) for (const f of x.fees || []) { if (f.kind.includes('+') || (f.per === 'trip') !== ['transfer', 'guide'].includes(f.kind)) continue; const k = f.cur === 'KRW' ? 1 : FX.krw?.[f.cur]; if (!k) continue; (acc[x.country + '|' + f.kind] ||= []).push(f.n * k * (f.per === 'round' ? 18 / (f.holes || 18) : 1)); }
  for (const [key, v] of Object.entries(acc)) if (v.length >= 3) { v.sort((a, b) => a - b); EST[key] = { krw: v[Math.floor(v.length / 2)], n: v.length }; } }
const PER_TRIP = new Set(['transfer', 'guide']);
// 상품마다 화면에 쓸 값만 추려요. 현지 비용 상태(st): ok 합계 확인 / partial 일부 금액 미확인 / perRound 라운드 수 모름 / none 못 찾음 / unknown 미확인.
const items = j.items.filter((x) => x.price > 0).map((x) => {
  let L = { state: 'unknown' };
  if ('fees' in x) L = localTotal({ fees: x.fees, unpriced: x.unpriced || [] }, x.rounds, FX);
  let est = [];
  if (L.state === 'partial' && x.rounds) { const miss = L.unpriced.filter((k) => EST[x.country + '|' + k]);
    if (miss.length) { est = miss.map((k) => { const e = EST[x.country + '|' + k]; const times = PER_TRIP.has(k) ? 1 : x.rounds.rounds; return { kind: k, krw: r1k(e.krw * times), times, per: PER_TRIP.has(k) ? 'trip' : 'round', n18: Math.round(e.krw), from: e.n }; });
      L = { ...L, krw: r1k(L.krw + est.reduce((a, b) => a + b.krw, 0)), unpriced: L.unpriced.filter((k) => !miss.includes(k)) }; if (!L.unpriced.length) L.state = 'ok'; } }
  const parts = L.parts || (L.state === 'perRound' ? x.fees : []) || [];
  const det = parts.map((f) => `${kn(f.kind)} ${amt(f)}${f.per === 'round' ? ` (${f.holes}홀당)` : ' (1회)'}${f.times ? ` × ${f.times}${f.per === 'round' ? '회' : ''} ≈ ${(f.krw || 0).toLocaleString('ko-KR')}원` : ''}|${f.line}`);
  const tot = L.state === 'ok' || L.state === 'partial' ? r1k(x.price + L.krw) : null;
  return {
    s: x.seller, t: x.title, u: x.url, p: x.price, n: x.nights || null, d: x.days || null, c: ORDER.includes(x.country) ? x.country : '기타',
    r: x.rounds ? x.rounds.rounds : null, rEst: !!(x.rounds && x.rounds.est), est, parts: (L.parts || []).map((f) => ({ k: kn(f.kind), krw: r1k(f.krw), t: f.times, pr: f.per, g4: !!f.g4 })), st: L.state, lk: L.krw ?? null, per18: L.per18 ?? null,
    kinds: [...new Set(parts.map((f) => kn(f.kind)))], unk: (L.unpriced || []).map(kn), det, tot, mo: x.months || null, dy: hotelKrw(x), dw: x.diyWhy || null, f: x.facts || null, im: imgOf(x.facts), tx: taxiOf(x), hx: hcmOf(x),
  };
});

// 같은 국가·같은 박수 상품끼리 1인 총액 순위(합계가 확인된 상품만, 3개 이상일 때만).
const peers = {};
for (const x of items) if (x.st === 'ok' && x.n) (peers[x.c + '|' + x.n] ||= []).push(x);
for (const g of Object.values(peers)) {
  if (g.length < 3) continue;
  g.sort((a, z) => a.tot - z.tot);
  const med = g[Math.floor(g.length / 2)].tot;
  g.forEach((x, i) => { x.rank = i + 1; x.of = g.length; x.med = med; });
}
// 추천 패키지: 현지 비용까지 합계가 확인됐고, 같은 조건 상품 중 총액이 낮은 편(중간값 이하)인 상품. 국가마다 고르게.
const rec = [];
const recBy = {};
for (const x of items.filter((x) => x.rank && x.tot < x.med).sort((a, z) => a.tot / a.med - z.tot / z.med)) (recBy[x.c] ||= []).push(x);
for (let k = 0; rec.length < 8 && k < 4; k++) for (const c of ORDER) { const g = recBy[c]; if (g && g[k] && rec.length < 8) rec.push(g[k]); }

const counts = {}; for (const x of items) counts[x.c] = (counts[x.c] || 0) + 1;
const countries = ORDER.filter((c) => counts[c]);
const sellers = Object.entries(j.sellers || {}).filter(([, v]) => v.ok).map(([k]) => k);
const kst = j.builtAt ? new Date(new Date(j.builtAt).getTime() + 9 * 3600e3).toISOString().slice(0, 10) : '';
const nOk = items.filter((x) => x.st === 'ok').length;
const DATA = JSON.stringify({ items, rec: rec.map((x) => items.indexOf(x)), countries, counts, sellers, kst }).replace(/</g, '\\u003c');

// 티고다 메인 화면과 같은 모양(2026-12-24 사용자: "골프장과 비슷하게 중간중간 캐릭터, 최대한 비슷한 룩"):
// 메인 템플릿의 스타일을 그대로 가져오고(빌드 때 읽어서 항상 같게), 카드 그림(scene)도 같은 함수를 써요. 캐릭터는 깨끗한 누끼(prototype/crew/pkg, crew/logo)를 페이지 안에 넣어요(알파 서버는 정해진 파일만 열어서).
const TPL = readFileSync(new URL('../prototype/real-template.html', import.meta.url), 'utf8');
const MAIN_CSS = (TPL.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
const SCENE = (TPL.match(/function scene\(c,tall\)\{[\s\S]*?<\/svg>`\}/) || [])[0] || 'function scene(){return ""}';
const img = (f) => 'data:image/webp;base64,' + readFileSync(new URL('../prototype/crew/' + f, import.meta.url)).toString('base64');
const CREW = Object.fromEntries(['tee-blue', 'look-blue', 'basket', 'bag-yellow', 'ball-orange', 'set-mint', 'putt-pink', 'tee-yellow', 'bag-blue'].map((k) => [k, img(`pkg/${k}.webp`)]));
const LOGO = img('logo.webp');
const PKG_CSS = `
.logo{color:#fff;text-decoration:none}header .alpha{font-size:12px;color:#d7eadf;background:#ffffff1a;border-radius:8px;padding:2px 8px;margin-left:4px}header a.calc{margin-left:auto;color:#d7eadf;font-size:14px;text-decoration:none;padding:6px 10px;border-radius:10px}header a.calc:hover{background:#ffffff1a}
.hero .cad img{height:118px;width:auto;display:block}
.urlbox{position:relative;background:var(--card);border-radius:22px;box-shadow:var(--clay);padding:20px 20px 18px;margin:0 0 8px}
.urlbox .ucr{position:absolute;right:16px;top:-30px;height:78px;width:auto}
.urlbox form{display:flex;gap:8px;margin-top:12px}.urlbox input{flex:1;border:1px solid var(--line);border-radius:14px;padding:12px 14px;font-size:15px;background:var(--bg);outline:none}
.urlbox input:focus{border-color:var(--green)}.urlbox button{border:0;border-radius:14px;padding:0 20px;font-weight:800;color:#fff;cursor:pointer;background:var(--green);min-height:48px}
.urlbox .ex{font-size:13px;color:var(--sub);margin:10px 0 0}
@media(max-width:600px){.urlbox form{flex-direction:column}.urlbox .ucr{height:62px;top:-24px}}
.quick .qh small{white-space:normal}
.rec .rp em{display:block;font-style:normal;font-size:12px;color:#15803d;font-weight:700;text-align:right;flex-basis:100%}
.rec .rp small{flex-basis:100%;text-align:right;font-size:11px;color:var(--sub)}
.rec .rt .cc{position:absolute;z-index:1;right:8px;top:8px;background:#fff;color:#0f1a14;font-size:11px;font-weight:800;border-radius:6px;padding:2px 6px}
.rec .rt .rcr{position:absolute;z-index:1;left:6px;bottom:2px;height:62px;width:auto}
.rec .rt .rim{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.rec .rt .rimn{position:absolute;z-index:1;right:8px;bottom:6px;font-size:11px;font-weight:700;color:#fff;background:rgba(0,0,0,.5);border-radius:6px;padding:1px 6px;max-width:70%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#land[hidden],#res[hidden]{display:none!important}
.rec .rb b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#res .rhead{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px;margin:20px 0 8px}#res .rhead h2{display:block;font-size:20px;margin:0}
#res .rhead select{margin-left:auto;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:8px 10px;font-size:14px;min-height:40px}
.pnote{position:relative;font-size:13px;color:var(--sub);background:var(--card);border-radius:18px;box-shadow:var(--clay);padding:12px 14px 12px 74px;margin:4px 0 12px;min-height:64px}.pnote img{position:absolute;left:10px;bottom:6px;height:54px;width:auto}
.schips{display:flex;gap:6px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:none}.schips .chip{flex:none;white-space:nowrap}
#list .card .thumb .cc{max-width:calc(100% - 16px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#list .card .info h4{font-size:17px;line-height:1.4;word-break:keep-all}
#list .card .feats{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}#list .card .feats span{font-size:12.5px;border-radius:7px;padding:3px 8px;background:var(--soft);color:#14653a}
.plinks{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.plinks a{font-size:14px;font-weight:700;text-decoration:none;border-radius:12px;padding:9px 14px}
.plinks .pv{background:var(--bg);color:var(--ink);border:1px solid var(--line)}.plinks .cl{color:#fff;background:var(--green)}
.prices .lbl{font-size:12px;color:var(--sub)}.prices .big.u{font-size:16px;color:#6b7a71}
.pkr{display:flex;justify-content:space-between;gap:8px;font-size:13px}.pkr span:first-child{color:var(--sub)}.pkr span:last-child{white-space:nowrap;flex:none}.pkr.u span:last-child{color:#9aa6a0}
.rk{font-size:12.5px;font-weight:700;color:#15803d}.rk.hi{color:#b45309}
.prices details{font-size:12.5px;color:var(--sub)}.prices summary{cursor:pointer;color:var(--green);font-weight:600}.prices details li{margin:3px 0}.prices details .o{display:block;color:#8a978f;font-size:11.5px}
.diy{margin-top:12px;padding:12px 14px;border-radius:16px;background:var(--bg);font-size:13px;color:var(--sub);display:flex;flex-direction:column;gap:4px}
.diy>b{color:var(--ink);font-size:14px}.diy .pkr span:last-child{color:var(--ink)}.diy .sm{font-weight:700;border-top:1px solid var(--line);padding-top:4px}
.diy .rs{font-weight:800;background:#eaf2ff;border-radius:10px;padding:7px 10px;margin-top:2px}.diy .rs span:first-child{color:var(--ink)}.diy .o{margin:0;font-size:12px}
.diy b.est{font-size:11px;color:#9a3412;background:#ffedd5;border-radius:6px;padding:1px 5px}
.pempty{text-align:center;padding:28px 16px;background:var(--card);border-radius:22px;box-shadow:var(--clay);color:var(--sub)}.pempty img{height:110px;width:auto;display:block;margin:0 auto 8px}
.more2{display:block;margin:6px auto 30px}
#list .card.pk .prices .big{white-space:nowrap}#list .card.pk{grid-template-rows:auto 1fr}#list .card.pk .thumb{grid-column:1;grid-row:1/3}#list .card.pk .info{grid-column:2;grid-row:1;padding-bottom:0}#list .card.pk .prices{grid-column:3;grid-row:1/3}#list .card.pk .pkx{grid-column:2;grid-row:2;padding:0 18px 16px}#list .card.pk .plinks{margin-top:10px}#list .card.pk .prices .low>div{align-items:flex-end}
@container (max-width:780px){#list .card.pk{grid-template-columns:minmax(0,1fr)!important}#list .card.pk>*{grid-column:1!important;grid-row:auto!important}#list .card.pk .thumb{min-height:110px}#list .card.pk .info{padding:14px 16px 8px!important}#list .card.pk .prices{display:flex!important;border-left:0;border-top:1px solid var(--line);padding:12px 16px 14px}#list .card.pk .prices>*{margin:0!important}#list .card.pk .prices .low{padding:0!important;align-self:stretch}#list .card.pk .prices .low>div{flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-items:baseline;width:100%;gap:0 8px}#list .card.pk .pkx{padding:0 16px 16px!important}}
/* 결과 카드(2026-12-25 사용자: 깔끔하고 한눈에, 골프장·호텔·항공을 앞에 간단히) */
.pkc{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 18px;margin-bottom:14px;display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:6px 22px;grid-template-rows:auto auto auto auto 1fr}
.pkc .ph{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12.5px;color:var(--sub)}
.pkc .ph .sl{font-weight:800;color:var(--green);background:var(--soft);border-radius:8px;padding:3px 9px}
.pkc .ph .mo{color:#14653a;font-weight:700}
.pkc h4{grid-column:1;margin:2px 0 4px;font-size:16px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pkc .fx{grid-column:1;margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 12px;font-size:13.5px;align-content:start}
.pkc .fx dt{color:var(--sub);font-weight:700;white-space:nowrap}.pkc .fx dd{margin:0;color:var(--ink);overflow-wrap:anywhere}
.pkc .fx dd.no{color:#9aa6a0}.pkc .fx dd.chs{display:flex;flex-wrap:wrap;gap:4px}.pkc .fx .ch{background:#eef6f1;color:#1d5c3a;border-radius:8px;padding:2px 7px;font-size:12.5px;line-height:1.45}.pkc .fx .ch.nx{background:#fff1e8;color:#a04a14}.pkc .fx dd .ex{color:#9aa6a0}
.pkc .pp{grid-column:2;grid-row:2/6;align-self:start;background:var(--bg);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:5px}
.pkc .pp small{font-size:12px;color:var(--sub)}.pkc .pp .big{font-size:24px;font-weight:900;letter-spacing:-.3px;color:var(--ink);white-space:nowrap}.pkc .pp .big.u{font-size:16px;color:var(--sub)}
.pkc .pp .brk{font-size:12.5px;color:var(--sub)}
.pkc .dsum{margin-top:4px;border-top:1px solid var(--line);padding-top:8px;font-size:13px;display:flex;flex-direction:column;gap:3px}
.pkc .dsum .pkr span:last-child{font-weight:800;color:var(--ink)}.pkc .dsum .dtl{color:var(--mut,#667);font-size:12px}.pkc .dsum .nn{font-style:normal;font-weight:500;color:#98a}.pkc .dsum .sm{border-top:1px dashed var(--line);padding-top:4px}.pkc .dsum .rs{background:#eaf2ff;border-radius:10px;padding:6px 9px}
.pkc details{grid-column:1;font-size:13px;color:var(--sub)}.pkc details summary{cursor:pointer;font-weight:700;color:var(--green);list-style:none}.pkc details summary::-webkit-details-marker{display:none}
.pkc details summary:before{content:'+ '}.pkc details[open] summary:before{content:'− '}
.pkc details .in{margin-top:8px;display:flex;flex-direction:column;gap:4px}.pkc details ul{margin:4px 0;padding-left:18px}.pkc details .o{display:block;font-size:11.5px;color:#9aa6a0}
.pkc details b.est{font-size:11px;color:#9a3412;background:#ffedd5;border-radius:6px;padding:1px 5px}
.pkc .plinks{grid-column:1;margin-top:6px;align-self:start}.pkc details{align-self:start}
.pkc .pim{position:relative;border-radius:14px;overflow:hidden;background:var(--soft)}.pkc .pim img{width:100%;height:100%;object-fit:cover;display:block}
.pkc .pim span{position:absolute;left:8px;bottom:8px;max-width:calc(100% - 16px);font-size:11.5px;font-weight:700;color:#fff;background:rgba(0,0,0,.5);border-radius:7px;padding:2px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pkc.hasim{grid-template-columns:190px minmax(0,1fr) 360px}.pkc.hasim .pim{grid-column:1;grid-row:1/6;align-self:start;height:170px}
.pkc.hasim .ph,.pkc.hasim h4,.pkc.hasim .fx,.pkc.hasim details,.pkc.hasim .plinks{grid-column:2}.pkc.hasim .pp{grid-column:3;grid-row:1/6}
.pkc .pp{gap:8px;background:none;padding:0}.pkc .bx{background:var(--bg);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:3px;font-size:13px}.pkc .bx.dv{background:#eef5ff}.pkc .bh{font-weight:800;font-size:13.5px;margin-bottom:2px}.pkc .bh small{font-weight:500;color:var(--sub);font-size:11.5px}
.pkc .bx .pkr span:last-child{font-weight:700;white-space:nowrap}.pkc .bx .sm{border-top:1px dashed var(--line);padding-top:5px;margin-top:2px;font-size:14px}.pkc .bx .sm span{font-weight:800}.pkc .bx .u span:last-child{font-weight:500}.pkc .bx .nn,.pkc .bx p.nn{font-style:normal;font-weight:500;color:#889;font-size:11.5px;margin:0}
.pkc .vd{border-radius:12px;padding:7px 12px;font-weight:800;font-size:15px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px}.pkc .vd small{font-weight:500;font-size:11.5px}.pkc .vd.lo{background:#e6f6ec;color:#15803d}.pkc .vd.mid{background:#f1f3f5;color:#374151}.pkc .vd.hi{background:#fdeee6;color:#c2410c}.pkc .vd.na{background:#f5f5f5;color:#667}
.pkc .sumry{font-size:12.5px;line-height:1.55;background:#fffbea;border-radius:12px;padding:9px 12px;color:#333}.pkc .star{color:#e0a100;font-size:12px;font-weight:700;white-space:nowrap}
@media(max-width:780px){.pkc{grid-template-columns:minmax(0,1fr);grid-template-rows:none;padding:14px}.pkc .pp{grid-column:1;grid-row:auto}.pkc details,.pkc .plinks{grid-column:1;align-self:start}.pkc.hasim{grid-template-columns:minmax(0,1fr)}.pkc.hasim>*{grid-column:1!important;grid-row:auto!important}.pkc.hasim .pim{height:150px}.pkc .pp .tot{display:flex;flex-direction:column;gap:2px}}
.tee .pkrow{display:flex;justify-content:center;align-items:flex-end;gap:14px;padding:26px 16px 6px;background:linear-gradient(#ffffff,#eef8f1)}
.tee .pkrow img{height:84px;width:auto;animation:pkhop 1s ease-in-out infinite}.tee .pkrow img:nth-child(2){animation-delay:.15s}.tee .pkrow img:nth-child(3){animation-delay:.3s}
@keyframes pkhop{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px)}}
@media(prefers-reduced-motion:reduce){.tee .pkrow img{animation:none}}
`;
const HOLES = [['tee-blue', '티샷', '국가·출발월만 고르기', '고른 뒤 \'패키지 검색\'을 누르면 여행사 상품을 한 화면에 모아 보여드려요.'],
  ['look-blue', '세컨드 샷', 'AI 캐디가 상품 설명을 읽어요', '상품가에 빠진 캐디피·카트비·캐디팁을 불포함 사항에서 찾아 원화로 바꿔요. 못 읽은 건 \'미확인\'으로 남겨요.'],
  ['basket', '퍼트', '현지 비용까지 1인 총액 비교', '같은 국가·같은 일정 상품끼리 1인이 실제로 내는 총액 순서로 보여드려요.'],
  ['bag-yellow', '홀아웃', '직접 예약하면 얼마인지도', '항공(최근 검색가)과 골프(티고다에서 모은 캐디·카트 포함 가격)를 같은 날짜로 계산해 나란히 보여드려요.']];
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>티고다 골프 패키지 비교 (알파)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>${MAIN_CSS}${PKG_CSS}</style></head><body>
<div id="tee" class="tee" role="status" aria-live="polite" hidden><div class="teecard"><div class="pkrow"><img src="${CREW['tee-blue']}" alt=""><img src="${CREW['look-blue']}" alt=""><img src="${CREW['basket']}" alt=""></div><div class="teest"><span>여행사 패키지 모으는 중</span></div></div></div>
<header><div class="wrap"><a class="logo" href="list.html"><img class="lg3d lgcrew" src="${LOGO}" alt="" aria-hidden="true">티고다</a><span class="alpha">패키지 비교 · 알파</span><a class="calc" href="./">원가 계산기</a></div></header>
<section class="hero"><div class="wrap">
  <div class="head"><div class="t"><p class="eyebrow">국내 여행사 골프 패키지 한눈에 비교</p><h1><span class="l2">골프 패키지를</span> <span class="l2">현지 비용까지 더한 총액으로</span><br><span class="hl">여러 여행사 상품을 한눈에 비교하세요.</span></h1>
  <p id="herosub">캐디피·카트비처럼 현지에서 따로 내는 돈까지 더해 1인 총액으로 비교해 드려요.</p></div>
  <div class="cad"><img src="${CREW['bag-blue']}" alt="" aria-hidden="true"></div></div>
  <form class="search" id="sf">
    <div class="f"><label for="q-c">국가</label><select id="q-c"></select></div>
    <div class="f"><label for="q-m">출발월</label><select id="q-m"></select></div>
    <div class="f"><label for="q-n">일정</label><select id="q-n"><option value="">전체</option><option value="2">2박</option><option value="3">3박</option><option value="4">4박</option><option value="5">5박 이상</option></select></div>
    <button class="go" type="submit" id="go">티샷! 패키지 검색</button>
  </form>
  <div class="stats" id="stats"></div>
</div></section>
<div class="wrap" id="land">
  <div class="quick" id="quick"></div>
  <section class="urlbox" aria-labelledby="u-h"><img class="ucr" src="${CREW['set-mint']}" alt="" aria-hidden="true"><span class="eb">여기 없는 상품</span><h2 class="sech" id="u-h">패키지 링크를 넣으면 직접 예약 원가를 계산해 드려요</h2>
    <form id="uf" action="./" method="get"><input name="url" type="url" required placeholder="여행사 패키지 상품 주소 붙여넣기" autocomplete="off"><button type="submit">원가 계산</button></form>
    <p class="ex">항공(최근 검색가)과 골프(티고다에서 모은 캐디·카트 포함 1인 가격)를 같은 일정으로 계산하고, 호텔은 직접 넣을 수 있어요. 네이버 스마트스토어 등 일부 사이트는 링크 대신 상품 설명을 붙여 넣어 주세요.</p></section>
  <section class="round" aria-labelledby="round-h"><span class="eb">이용 안내</span><h2 class="sech" id="round-h">티고다 AI 캐디가 패키지 비교도 도와드려요</h2>
  <ol class="holes">${HOLES.map(([k, no, b, p]) => `<li><span class="ic"><img src="${CREW[k]}" alt="" aria-hidden="true"></span><span class="no">${no}</span><b>${b}</b><p>${p}</p></li>`).join('')}</ol></section>
</div>
<div class="wrap" id="res" hidden>
  <div class="rhead"><h2 id="rh"></h2><span class="sub" id="rs"></span><select id="sort" aria-label="정렬"><option value="tot">1인 총액 낮은 순</option><option value="p">상품가 낮은 순</option><option value="pn">1박당 총액 낮은 순</option></select></div>
  <p class="pnote"><img src="${CREW['tee-yellow']}" alt="" aria-hidden="true"><span id="rnote"></span></p>
  <div class="schips" id="schips" role="group" aria-label="여행사"></div>
  <div id="list"></div><button class="chip more2" id="more" hidden>더 보기</button>
</div>
<footer><div class="wrap"><div id="foot"></div></div></footer>
<script>
const D=${DATA};
const CR=${JSON.stringify({ empty: CREW['ball-orange'] })};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
${SCENE}
const hue=s=>{let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))>>>0;return (h%1000)/1000};
const sc=(x,i)=>scene({hue:hue(x.u),id:'p'+i,area:x.t});
const W=n=>n.toLocaleString('ko-KR')+'원';
$('q-c').innerHTML=D.countries.map(c=>'<option value="'+esc(c)+'">'+esc(c)+' ('+D.counts[c]+')</option>').join('');
// 출발월: 이번 달부터 6개월.
const now=new Date(Date.now()+9*3600e3);const ms=[];for(let i=0;i<6;i++){const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i,1));ms.push(d.toISOString().slice(0,7))}
$('q-m').innerHTML=ms.map((m,i)=>'<option value="'+m+'"'+(i===1?' selected':'')+'>'+m.slice(0,4)+'년 '+(+m.slice(5))+'월</option>').join('');
$('stats').innerHTML='<span><b>'+D.sellers.length+'<small>곳</small></b>비교 여행사</span><span><b>'+D.items.length+'<small>개</small></b>골프 패키지</span><span><b>'+D.items.filter(x=>x.st==='ok').length+'<small>개</small></b>현지 비용까지 총액 확인</span>';
$('foot').textContent=D.kst+' 기준 '+D.sellers.join(' · ')+' 상품 목록. 가격은 각 여행사 목록의 1인 최저 출발가예요(유류할증료·세금은 대부분 포함, 일부 상품은 불포함). 출발일·인원에 따라 달라지니 예약 전 상품 페이지에서 꼭 확인하세요.';
const calcUrl=x=>'./?url='+encodeURIComponent(x.u)+'&c='+encodeURIComponent(x.c)+'&t='+encodeURIComponent(x.t)+($('q-m').value?'&m='+$('q-m').value:'');
const r1=n=>Math.round(n/1000)*1000;
const dd2=s=>(+s.slice(5,7))+'/'+(+s.slice(8));
const sched=x=>(x.n?x.n+'박'+(x.d?' '+x.d+'일':''):'')+(x.r?' · '+x.r+'라운드'+(x.rEst?' (추정)':''):'');
const RCR=['tee-blue','putt-pink','tee-yellow','basket'];
// 추천 패키지(메인의 추천 골프장 카드와 같은 모양)
$('quick').innerHTML=D.rec.length?'<div class="qh"><div><span class="eb">추천 패키지</span><h2 class="sech">현지 비용까지 더해도 저렴한 편인 상품</h2></div><small>현지 비용 금액을 확인한 상품 중 같은 국가·같은 일정보다 총액이 낮은 상품</small></div><div class="recs">'+D.rec.map(i=>{const x=D.items[i];return '<button type="button" class="rec" data-i="'+i+'"><span class="rt">'+(x.im?'<img class="rim" src="'+esc(x.im[0])+'" alt="'+esc(x.im[1])+'" loading="lazy" referrerpolicy="no-referrer"><span class="rimn">'+esc(x.im[1])+'</span>':sc(x,'r'+i))+'<span class="cc">'+esc(x.c)+'</span></span><span class="rb"><b>'+esc(x.t)+'</b><small>'+esc(x.s)+' · '+esc(sched(x))+'</small><span class="rp"><strong>'+W(x.tot)+'</strong><em>같은 '+x.n+'박 '+x.of+'개 중 '+(x.rank===1?'가장 저렴':x.rank+'번째')+'</em><small>최저 출발가 + 현지 비용</small></span></span></button>'}).join('')+'</div>':'';
document.querySelectorAll('.rec').forEach(b=>b.onclick=()=>{const x=D.items[+b.dataset.i];go({c:x.c,n:x.n>=5?'5':String(x.n||''),m:$('q-m').value,focus:+b.dataset.i})});
// 검색: 메인 화면처럼 잠깐 캐디들이 모으는 장면을 보여 줘요(데이터는 이미 페이지 안에 있어요).
let Q={},shown=20;
function go(q,push=true,anim=true){Q=q;$('q-c').value=q.c;$('q-n').value=q.n||'';if(q.m)$('q-m').value=q.m;Q.seller='';shown=20;
  if(push)history.pushState(q,'','?'+new URLSearchParams({c:q.c,m:q.m||'',n:q.n||''}));
  const show=()=>{$('land').hidden=true;$('res').hidden=false;render();window.scrollTo(0,$('res').offsetTop-8)};
  if(anim&&!matchMedia('(prefers-reduced-motion: reduce)').matches){$('tee').hidden=false;setTimeout(()=>{$('tee').hidden=true;show()},650)}else show()}
$('sf').onsubmit=e=>{e.preventDefault();go({c:$('q-c').value,m:$('q-m').value,n:$('q-n').value})};
$('sort').onchange=()=>{shown=20;render()};
$('more').onclick=()=>{shown+=20;render()};
window.onpopstate=e=>{if(e.state&&e.state.c)go(e.state,false,false);else{$('land').hidden=false;$('res').hidden=true}};
const nOk=n=>x=>!n||(n==='5'?x.n>=5:x.n===+n);
// 고른 출발월의 가격: 출발월별 가격을 주는 여행사(한진관광)는 그 달 최저가, 아닌 곳은 목록의 최저 출발가(출발월 미확인).
function eff(x){const mp=x.mo&&Q.m?x.mo[Q.m]:null;const p=mp||x.p;return {...x,p,mon:!!mp,tot:(x.st==='ok'||x.st==='partial')?Math.round((p+x.lk)/1000)*1000:null}}
function card(x,i){
  const mm=+String(Q.m).slice(5);const kinds=x.kinds.join('·');const f=x.f||{};
  const known=x.st==='ok'||x.st==='partial';
  let big,brk='',rows='<div class="pkr"><span>'+(x.mon?'상품가 ('+mm+'월 출발 최저가)':'상품가 (최저 출발가'+(x.mo||!Q.m?'':', 출발월 미확인')+')')+'</span><span>'+W(x.p)+'</span></div>';
  if(x.st==='ok'){big='약 '+W(x.tot);brk='상품가 '+W(x.p)+' + 현지 지불 '+W(x.lk);rows+='<div class="pkr"><span>현지 지불 ('+esc(kinds)+')</span><span>+'+W(x.lk)+'</span></div>'}
  else if(x.st==='partial'){big='약 '+W(x.tot)+' 이상';brk='상품가 '+W(x.p)+' + 현지 지불 '+W(x.lk)+' + '+esc(x.unk.join('·'))+' 금액 미확인';rows+='<div class="pkr"><span>현지 지불 ('+esc(kinds)+')</span><span>+'+W(x.lk)+'</span></div><div class="pkr u"><span>'+esc(x.unk.join('·'))+'</span><span>금액 미확인</span></div>'}
  else{big=W(x.p);brk=x.st==='perRound'?'상품가 · 현지 지불 '+(x.per18?'18홀마다 +'+W(x.per18):'따로')+' (라운드 수 미확인)':x.st==='none'?'상품가 · 현지 지불은 설명에서 못 찾음':'상품가 · 현지 지불 미확인';
    rows+='<div class="pkr u"><span>현지 지불</span><span>'+(x.st==='perRound'?(x.per18?'18홀마다 +'+W(x.per18):'금액 확인'):x.st==='none'?'설명에서 못 찾음':'미확인')+'</span></div>'}
  const rk=x.rk?'<div class="rk'+(x.rk>x.of/2?' hi':'')+'">같은 '+x.n+'박 총액 확인 '+x.of+'개 중 '+(x.rk===1?'가장 저렴':x.rk===x.of?'가장 비쌈':x.rk>x.of/2?'비싼 쪽 ('+x.rk+'번째)':x.rk+'번째로 저렴')+'</div>':'';
  const det=x.det.length?'<ul>'+x.det.map(s=>{const[a,b]=s.split('|');return '<li>'+esc(a)+'<span class="o">상품 설명 원문: '+esc(b)+'</span></li>'}).join('')+'</ul>':'';
  // 직접 예약 참고(항공+골프). 호텔·차량·식사는 빼고 계산했으니 '원가'나 '마진'이라고 하지 않아요.
  let dsum='',ddet='';const y=x.dy&&Q.m?x.dy[Q.m]:null;
  if(y){const dd=s=>(+s.slice(5,7))+'/'+(+s.slice(8));const sum=y.air?y.air+y.golf:null;
    ddet='<b>직접 예약 참고 ('+dd(y.dep)+'~'+dd(y.ret)+' 기준, 호텔 빼고)</b><div class="pkr"><span>항공 왕복 '+(y.air?(y.direct?'직항':'경유 포함')+' 최근 검색가'+(y.flex?' (비슷한 날짜 기준)':''):'')+'</span><span>'+(y.air?W(y.air):'가격 없음')+'</span></div><div class="pkr"><span>골프 '+x.r+'회 ('+(y.named?'상품 골프장 '+y.nGolf+'곳':'<b class="est">지역 추정</b> 이 지역 골프장 '+y.nGolf+'곳')+' 중간값, 캐디·카트 포함)</span><span>'+W(y.golf)+'</span></div>';
    // 2027-01-01 사용자: 항공·골프·호텔을 항목별로 한 줄씩. 호텔은 가격 연결 전이라 '준비 중'으로 자리만 둬요.
    dsum='<div class="dsum"><div class="dtl">직접 예약하면 ('+dd(y.dep)+'~'+dd(y.ret)+')</div><div class="pkr"><span>항공 왕복</span><span>'+(y.air?W(y.air):'<i class="nn">가격 없음</i>')+'</span></div><div class="pkr"><span>골프 '+x.r+'회'+(y.named?'':' <b class="est">지역 추정</b>')+'</span><span>'+W(y.golf)+'</span></div><div class="pkr"><span>호텔 '+(x.n||y.nights)+'박</span><span><i class="nn">가격 준비 중</i></span></div>';
    if(x.hx)dsum+='<div class="pkr"><span>이동 <b class="est">차량 호출 추정</b></span><span>약 '+W(x.hx.krw).replace(/원$/,'')+'~'+W(x.hx.krwHi)+'<i class="nn">/대 · 골프장 왕복 '+x.hx.n+'회</i></span></div>';
    if(x.tx)dsum+='<div class="pkr"><span>이동 <b class="est">택시 추정</b></span><span>약 '+W(x.tx.krw).replace(/원$/,'')+'~'+W(x.tx.krwHi)+'<i class="nn">/대</i></span></div>';
    if(!sum)dsum+='</div>';
    if(sum){dsum+='<div class="pkr sm"><span>항공+골프 합계</span><span>'+W(sum)+'</span></div>';
      if(x.st==='ok'){const w=x.tot-sum;dsum+='<div class="pkr rs"><span>남는 몫 (호텔·차량·식사)</span><span>'+(w>=0?W(w):'-'+W(-w))+'</span></div>'}
      dsum+='</div>';
      if(y.perDay)ddet+='<span class="o">하루 '+(18*y.perDay)+'홀 일정이라 골프는 그 날 18홀 가격 × '+y.perDay+'로 계산했어요. 36홀 할인이 있으면 더 낮아요.</span>';
      if(x.hx)ddet+='<span class="o">이동: 호치민 시내(1군)↔골프장 약 '+x.hx.gk+'km 왕복 × '+x.hx.n+'회, 약 '+x.hx.vnd.toLocaleString('ko-KR')+'~'+x.hx.vndHi.toLocaleString('ko-KR')+'동(차 1대). 공식 요금표가 없어, 차량 호출 앱 실제 이용 2건(2026년 12월 말, 골프장 구간 km당 약 13,900~15,200동)을 기준으로 km당 12,000~18,000동으로 넉넉히 잡았어요. 시간대와 차종에 따라 달라지고, 공항 이동은 빠져 있어요. 앱에서 확인해 주세요.</span>';
      if(x.tx)ddet+='<span class="o">이동: 공항↔방콕 시내 약 '+x.tx.ap+'km 왕복 + 시내↔골프장 약 '+x.tx.gk+'km 왕복 × '+x.r+'회, 방콕 택시 미터 공식 요금(첫 1km 40바트, km당 6.5~10.5바트, 공항 출발 50바트) 기준 약 '+x.tx.thb.toLocaleString('ko-KR')+'~'+x.tx.thbHi.toLocaleString('ko-KR')+'바트(차 1대). 낮은 값은 막힘 없는 경우, 높은 값은 가는 시간(골프장까지 약 '+x.tx.gmin+'분)의 절반을 막힌 길로 잡아 공식 대기 요금(분당 3바트)을 더한 값이에요. 톨비는 구간마다 달라 빠져 있어요. 그랩·렌트는 요금표가 공개되지 않아 앱에서 확인해 주세요.</span>';
      ddet+=x.st==='ok'?'<span class="o">패키지 총액에서 항공+골프를 뺀 금액이에요. 호텔 '+(x.n||y.nights)+'박·차량·식사 값과 비교해 보세요.'+(y.named?'':' 골프는 지역 추정이라 실제와 차이가 날 수 있어요.')+'</span>':'<span class="o">현지 비용 금액을 다 못 읽어서 패키지 총액에서 빼 보지 않았어요.</span>'}}
  else if(x.dy)ddet='<span class="o">'+mm+'월은 골프 가격을 아직 못 모아 직접 예약 비교를 못 했어요.</span>';
  // 골프장·호텔·항공·포함: 상품 설명에 적힌 것만. 없으면 '설명에 없음'.
  // 설명에 kg가 없을 때 항공사 공식 기본값. 공식 페이지에서 확인한 항공사만(2027-01-02: 제주항공 국제선 스탠다드 15kg, 베이직은 위탁 없음). 다른 항공사는 공식 페이지가 자동 확인을 막아 아직 비워 둬요.
  const BAGDEF={'제주항공':'15kg (스탠다드 운임 기준, 베이직 운임은 없음)'};
  const no='<dd class="no">설명에 없음</dd>';
  const gl=[...(f.golf||[]),...(f.golfRaw||[])];const g=gl.length?'<dd>'+esc(gl.join(', '))+(gl.length>1?' <span class="ex">('+gl.length+'곳)</span>':'')+'</dd>':no;
  const h=(f.hotel&&f.hotel.length)?'<dd>'+esc(f.hotel.join(', '))+(f.stars?' <span class="star" title="'+esc(f.starSrc||'상품 설명 기준')+'">'+'★'.repeat(f.stars)+' '+f.stars+'성급</span>':'')+'</dd>':f.stars?'<dd><span class="star">'+'★'.repeat(f.stars)+' '+f.stars+'성급</span> <span class="ex">(호텔 이름은 설명에 없음)</span></dd>':no;
  const bag=f.bagKg&&f.bagKg.length?' <span class="ex">· 위탁 수하물 '+(f.bagKg.length>1?f.bagKg[0]+'~'+f.bagKg[f.bagKg.length-1]+'kg (항공사별)':f.bagKg[0]+'kg')+'</span>':(f.air&&f.air.length===1&&BAGDEF[f.air[0]]?' <span class="ex">· 위탁 수하물 '+BAGDEF[f.air[0]]+' <b class="est">항공사 기본값</b></span>':' <span class="ex">· 위탁 수하물 kg 설명에 없음</span>');const a=(f.air&&f.air.length)?'<dd>'+esc(f.air.join(', '))+bag+'</dd>':f.bagKg?'<dd>'+bag+'</dd>':no;
  const inc=f.inc||{};const it=[['transfer','차량'],['breakfast','조식'],['lunch','중식'],['guide','가이드']].filter(([k])=>inc[k]!==null&&inc[k]!==undefined);
  // 2027-01-01 사용자: 상세 페이지의 긴 글을 카드에서 한눈에. 상세 글의 '포함/불포함' 목록을 그대로 줄여 보여요(없으면 예전 방식).
  const chips=(l,c)=>'<dd class="chs">'+l.map(t=>'<span class="ch'+(c?' '+c:'')+'">'+esc(t)+'</span>').join('')+'</dd>';
  const ic=(f.incl&&f.incl.length)?chips(f.incl):it.length?'<dd>'+it.map(([k,n])=>inc[k]?n+' 포함':'<span class="ex">'+n+' 별도</span>').join(' · ')+'</dd>':no;
  const xc=(f.excl&&f.excl.length)?chips(f.excl,'nx'):(f.incl&&f.incl.length)?no:'';
  const fx='<dl class="fx"><dt>골프장</dt>'+g+'<dt>호텔</dt>'+h+'<dt>항공</dt>'+a+'<dt>포함</dt>'+ic+(xc?'<dt>불포함</dt>'+xc:'')+'</dl>';
  const ph='<div class="ph"><span class="sl">'+esc(x.s)+'</span><span>'+esc(sched(x))+'</span>'+(x.mon?'<span class="mo">· '+mm+'월 출발 가격</span>':'')+'</div>';
  // 2027-01-02 사용자: 오른쪽에 '패키지 가격 구성'과 '티고다 기준 직접 예약 시'를 같은 항목 순서로 나란히, 아래에 정리 문장.
  const R=(a,b,c)=>'<div class="pkr'+(c?' '+c:'')+'"><span>'+a+'</span><span>'+b+'</span></div>';
  const EB='<b class="est">추정</b>';
  let pk='<div class="bx pk"><div class="bh">패키지 가격 구성 <small>1인</small></div>'+R(x.mon?'상품가 ('+mm+'월 출발 최저가)':'상품가 (최저 출발가)',W(x.p));
  const tipK=[];
  for(const q of x.parts){pk+=R(esc(q.k)+(q.pr==='round'&&q.t>1?' '+q.t+'회':'')+(q.g4?' <i class="nn">4인 기준</i>':''),'+'+W(q.krw));if(/캐디팁/.test(q.k))tipK.push(q.krw)}
  for(const e of x.est){const nm=({caddie:'캐디피',cart:'카트비',tip:'캐디팁',transfer:'미팅·샌딩비',guide:'기사·가이드 경비'})[e.kind]||e.kind;pk+=R(nm+(e.per==='round'&&e.times>1?' '+e.times+'회':'')+' '+EB,'+'+W(e.krw),'e');if(e.kind==='tip')tipK.push(e.krw)}
  for(const u of x.unk)pk+=R(esc(u),'<i class="nn">금액 미확인</i>','u');
  if(!known)pk+=R('현지 필수 비용','<i class="nn">'+(x.st==='perRound'?'라운드 수 미확인':x.st==='none'?'설명에서 못 찾음':'미확인')+'</i>','u');
  pk+=R(known?'1인 총액'+(x.st==='partial'?' (일부 빠짐)':''):'1인 상품가',known?W(x.tot)+(x.st==='partial'?' 이상':''):W(x.p),'sm')+'</div>';
  // 직접 예약: 항공(최근 검색가)·골프(티고다 수집가, 캐디·카트 포함)·캐디팁(직접 가도 내요)·호텔(준비 중)·이동(추정).
  let dv='',sum=null,note='';const y2=y;
  if(y2){const tip=tipK.reduce((a,b)=>a+b,0);sum=y2.air?y2.air+y2.golf+tip+(y2.hotel?y2.hotel.krw:0):null;
    dv='<div class="bx dv"><div class="bh">티고다 기준 직접 예약 시 <small>1인 · '+dd2(y2.dep)+'~'+dd2(y2.ret)+(y2.nEst?' ('+y2.nights+'박으로 계산)':'')+'</small></div>'
      +R('항공 왕복'+(y2.air?' <i class="nn">'+(y2.direct?'직항':'경유 포함')+' 최근 검색가</i>'+(y2.flex?' <b class="est">비슷한 날짜 기준</b>':''):''),y2.air?W(y2.air):'<i class="nn">가격 없음</i>')
      +R('골프 '+x.r+'회'+(x.rEst?' '+EB:'')+' <i class="nn">'+(x.c==='일본'?'카트 포함 · 2인 플레이 기준':'캐디·카트 포함')+'</i>'+(y2.named?(y2.cov&&y2.cov[0]<y2.cov[1]?' <b class="est">'+y2.cov[1]+'곳 중 '+y2.cov[0]+'곳 가격 기준</b>':''):' <b class="est">지역 추정</b>'),W(y2.golf))
      +(tip?R('캐디팁 <i class="nn">직접 가도 내요</i>',W(tip)):'')
      +(y2.hotel?R('호텔 '+(x.n||y2.nights)+'박'+(y2.nEst?' '+EB:'')+' <i class="nn">'+esc(y2.hotel.src)+' 참고가 · 2인 1실 · '+(y2.hotel.tax?'세금 추정 포함':'세금 별도')+'</i>',W(y2.hotel.krw),y2.hotel.tax?'e':''):R('호텔 '+(x.n||y2.nights)+'박'+(y2.nEst?' '+EB:''),'<i class="nn">'+((x.f&&x.f.hotel&&x.f.hotel.length)?'가격 못 찾음':'호텔 이름 없음')+'</i>','u'))
      +(x.hx?R('이동 '+EB+' <i class="nn">차량 1대</i>','약 '+W(x.hx.krw).replace(/원$/,'')+'~'+W(x.hx.krwHi),'e'):x.tx?R('이동 '+EB+' <i class="nn">택시 1대</i>','약 '+W(x.tx.krw).replace(/원$/,'')+'~'+W(x.tx.krwHi),'e'):R('이동','<i class="nn">앱에서 확인</i>','u'))
      +(sum?R('합계 ('+(y2.hotel?'이동 제외':'호텔·이동 제외')+')',W(sum),'sm'):'')+(y2.hotel?'<p class="nn" style="margin:4px 0 0;font-size:11px">호텔: '+esc(y2.hotel.name)+' · '+dd2(y2.hotel.ci)+'~'+dd2(y2.hotel.co)+' 숙박 · '+dd2(y2.hotel.qd)+' 조회'+(y2.hotel.tax?' · 세금 '+esc(y2.hotel.tsrc):' · 세금·봉사료 빠진 금액')+'</p>':'')+'</div>';
  }else dv='<div class="bx dv"><div class="bh">티고다 기준 직접 예약 시</div><p class="nn">'+(x.dw==='nogolf'?'이 상품 골프장 가격이 티고다 데이터에 없어 계산하지 않았어요. 다른 골프장 평균으로 채우면 틀릴 수 있어서예요.':x.dy?mm+'월은 골프 가격을 아직 못 모아 계산하지 못했어요.':!x.r?'라운드 수를 몰라 계산하지 못했어요.':!x.n&&!x.d?'박 수를 몰라 계산하지 못했어요.':'이 지역은 항공·골프 가격을 아직 연결하지 못했어요.')+'</p></div>';
  // 비싼지 아닌지: 무엇과 비교했는지 같이 적어요. 호텔이 빠진 직접 예약 합계와 바로 싸다·비싸다 하지 않아요.
  let vd='';
  if(x.rk&&x.of)vd='<div class="vd '+(x.rk<=Math.ceil(x.of/3)?'lo':x.rk>x.of*2/3?'hi':'mid')+'">'+(x.rk<=Math.ceil(x.of/3)?'저렴한 편':x.rk>x.of*2/3?'비싼 편':'중간')+' <small>같은 '+esc(Q.c)+' '+x.n+'박 총액 확인 '+x.of+'개 중 '+x.rk+'번째</small></div>';
  else vd='<div class="vd na"><small>'+(known?'같은 일정 상품이 3개 미만이라 순위를 매기지 않았어요':'현지 비용 금액을 다 못 읽어 순위에서 뺐어요')+'</small></div>';
  const WHY=(y2&&y2.cov&&y2.cov[0]<y2.cov[1]?'다만 상품 골프장 '+y2.cov[1]+'곳 중 티고다에 가격이 있는 '+y2.cov[0]+'곳만으로 골프비를 계산해서, 나머지 골프장이 더 싸면 실제 차이는 줄어요. ':'')+'패키지는 단체 항공권과 골프장·호텔 계약가로 사서 개별 예약보다 싸게 나올 수 있어요. 또 패키지 가격은 가장 싼 출발일 기준이고, 직접 예약은 '+(y2?dd2(y2.dep):'')+' 출발 기준이에요.';
  if(known&&sum&&x.st==='ok'&&y2.hotel){const w=x.tot-sum;note='패키지는 상품가 '+W(x.p)+'에 현지에서 내는 '+W(x.tot-x.p)+'을 더해 1인 '+W(x.tot)+'이에요. 티고다가 찾아본 직접 예약은 항공 '+W(y2.air)+'(최근 검색가'+(y2.flex?', 비슷한 날짜 기준':'')+'), 골프 '+W(y2.golf)+'(캐디·카트 포함)'+(tipK.length?', 캐디팁':'')+', 호텔 '+(x.n||y2.nights)+'박 '+W(y2.hotel.krw)+'('+esc(y2.hotel.src)+' 참고가, 2인 1실 1인 몫'+(y2.hotel.tax?', 세금 추정 포함':', 세금 별도')+')을 더해 이동을 빼고 '+W(sum)+'이에요. '+(w>0?'직접 예약이 약 '+W(w)+' 싸요. 이동비(택시·차량)를 더해도 이 차이보다 적으면 직접 예약이 유리해요.':'직접 예약이 약 '+W(-w)+' 더 나와요. '+WHY)+(y2.hotel.tax?'':' 호텔 세금·봉사료가 빠진 금액이라 실제 직접 예약은 이보다 더 나와요.')+(x.est.length||x.rEst?' 추정 표시가 있는 금액은 실제와 다를 수 있어요.':'')}
  else if(known&&sum&&x.st==='ok'){const w=x.tot-sum;note='패키지는 상품가 '+W(x.p)+'에 현지에서 내는 '+W(x.tot-x.p)+'을 더해 1인 '+W(x.tot)+'이에요. 티고다가 찾아본 직접 예약은 항공 '+W(y2.air)+'(최근 검색가'+(y2.flex?', 비슷한 날짜 기준':'')+')와 골프 '+W(y2.golf)+'(티고다가 모은 캐디·카트 포함 가격)'+(tipK.length?', 캐디팁':'')+'을 더해 호텔과 이동을 빼고 '+W(sum)+'이에요. '+(w>0?'차이 '+W(w)+'로 호텔 '+(x.n||y2.nights)+'박과 이동을 해결하는 셈이라, 호텔을 1박 약 '+W(Math.round(w/(x.n||y2.nights)/1000)*1000)+'보다 싸게 구하면 직접 예약이 더 싸요.':'호텔을 빼도 직접 예약이 '+W(-w)+' 더 나와요. '+WHY)+(x.est.length||x.rEst?' 추정 표시가 있는 금액은 실제와 다를 수 있어요.':'')}
  else if(sum)note='현지 비용 금액을 다 못 읽어 패키지 총액과 직접 예약을 바로 견주지 않았어요.';
  const pp='<div class="pp">'+vd+pk+dv+(note?'<div class="sumry"><b>정리</b> '+note+'</div>':'')+'</div>';
  const estd=(x.est.length?'<span class="o">추정: '+x.est.map(e=>(({caddie:'캐디피',cart:'카트비',tip:'캐디팁',transfer:'미팅·샌딩비',guide:'기사·가이드 경비'})[e.kind]||e.kind)+' '+(e.per==='round'?'18홀당 ':'')+W(r1(e.n18))).join(', ')+'. 이 상품 설명에는 금액이 없어서, 같은 나라 다른 여행사 상품 설명에 적힌 금액의 중간값으로 넣었어요.</span>':'')+(x.rEst?'<span class="o">라운드 수가 설명에 없어서(무제한 라운드 등) '+(x.d||'')+'일 일정에서 첫날·마지막 날을 빼고 하루 18홀로 잡았어요.</span>':'');
  const more=(rows||det||ddet||estd)?'<details><summary>계산 자세히 보기</summary><div class="in">'+rows+det+(ddet?'<div class="in">'+ddet+'</div>':'')+estd+'<span class="o">환율은 티고다 가격표와 같은 값이에요. 포함 항목은 상품 설명에서 읽었어요.</span></div></details>':'';
  const pim=x.im?'<div class="pim"><img src="'+esc(x.im[0])+'" alt="'+esc(x.im[1])+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"><span>'+esc(x.im[1])+'</span></div>':'';
  return '<article class="pkc'+(x.im?' hasim':'')+'">'+pim+ph+'<h4>'+esc(x.t)+'</h4>'+fx+pp+more+'<div class="plinks"><a class="pv" href="'+esc(x.u)+'" target="_blank" rel="noopener noreferrer">상품 보기</a><a class="cl" href="'+esc(calcUrl(x))+'">직접 예약하면 얼마?</a></div></article>'}
function render(){
  const all=D.items.filter(x=>x.c===Q.c&&nOk(Q.n)(x));
  // 출발월별 가격이 있는 상품 중 그 달 출발이 없는 상품은 빼요.
  const base=all.filter(x=>!(x.mo&&Q.m&&!x.mo[Q.m])).map(eff),gone=all.length-base.length;
  const grp={};for(const x of base)if(x.st==='ok'&&x.n)(grp[x.n]||=[]).push(x);
  for(const g of Object.values(grp)){if(g.length<3)continue;g.sort((a,z)=>a.tot-z.tot);g.forEach((x,i)=>{x.rk=i+1;x.of=g.length})}
  const ss=[...new Set(base.map(x=>x.s))];
  $('schips').innerHTML=['<button class="chip" data-s="" aria-pressed="'+(!Q.seller)+'">전체 '+base.length+'</button>'].concat(ss.map(s=>'<button class="chip" data-s="'+esc(s)+'" aria-pressed="'+(Q.seller===s)+'">'+esc(s)+' '+base.filter(x=>x.s===s).length+'</button>')).join('');
  document.querySelectorAll('#schips .chip').forEach(b=>b.onclick=()=>{Q.seller=b.dataset.s;shown=20;render()});
  let L=base.filter(x=>!Q.seller||x.s===Q.seller);
  const so=$('sort').value,key=x=>so==='p'?x.p:so==='pn'?(x.tot??9e9)/(x.n||1):(x.tot??9e9);
  L.sort((a,z)=>key(a)-key(z)||a.p-z.p);
  if(Q.focus!=null){const ft=D.items[Q.focus].u;const f=L.find(x=>x.u===ft);if(f)L=[f].concat(L.filter(x=>x!==f));Q.focus=null}
  const m=$('q-m').value;
  $('rh').textContent=Q.c+(Q.n?' · '+(Q.n==='5'?'5박 이상':Q.n+'박'):'')+' 골프 패키지';
  $('rs').textContent=L.length+'개 · 여행사 '+ss.length+'곳';
  const nm=base.filter(x=>x.mon).length;$('rnote').innerHTML='<b>'+(+m.slice(5))+'월 출발</b> 기준이에요. '+(nm?'한진관광 '+nm+'개는 '+(+m.slice(5))+'월 출발 최저가'+(gone?'(그 달 출발이 없는 '+gone+'개는 뺐어요)':'')+', 나머지 여행사는 출발월별 가격을 아직 못 받아 <b>목록의 최저 출발가</b>로 보여드려요.':'이 국가는 출발월별 가격을 아직 못 받아 <b>목록의 최저 출발가</b>로 보여드려요.')+' 현지 비용을 못 읽은 상품은 총액 순서에서 뒤로 가요.';
  $('list').innerHTML=L.length?L.slice(0,shown).map(card).join(''):'<div class="pempty"><img src="'+CR.empty+'" alt="">조건에 맞는 패키지가 없어요. 일정을 \\'전체\\'로 바꿔 보세요.</div>';
  $('more').hidden=L.length<=shown}
const P=new URLSearchParams(location.search);if(P.get('c')&&D.counts[P.get('c')])go({c:P.get('c'),m:P.get('m')||'',n:P.get('n')||''},false,false);
</script></body></html>`;
writeFileSync(`${out}/list.html`, html);
console.log('현지 비용 상태', JSON.stringify(items.reduce((a, x) => (a[x.st] = (a[x.st] || 0) + 1, a), {})), '· 추정 넣은 상품', items.filter((x) => x.est.length).length, '· 라운드 추정', items.filter((x) => x.rEst).length, '· 사진 없는 상품', items.filter((x) => !x.im).length, '· 성급', items.filter((x) => x.f && x.f.stars).length, '· 수하물kg', items.filter((x) => x.f && x.f.bagKg).length, '· 추정 기준', JSON.stringify(EST));
console.log('패키지 모아보기 화면', items.length, '개 · 총액 확인', nOk, '· 순위 표시', items.filter((x) => x.rank).length, '· 추천', rec.length, '· 크기', Math.round(html.length / 1024) + 'KB');
