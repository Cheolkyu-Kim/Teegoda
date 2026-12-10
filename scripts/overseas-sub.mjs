// 해외 골프장 위치를 지역 아래 한 단계 더 나눕니다(사용자 요청 2026-12-10: '태국 > 방콕'은 너무 넓다, 빠툼타니도 방콕으로 들어감).
// 예약처가 준 주소(영어·베트남어·중국어·한국어)에서 지명을 찾아 한국어로 바꿉니다. 지명표: collectors/geo/overseas-places.json
//   p: 그 나라의 주(州)·성(省)·도시 목록 [한국어, [주소 속 별칭...]]. 주소 뒤쪽(더 큰 행정구역이 오는 자리)에 나온 것일수록 점수가 높아요.
//   d: 위에서 고른 곳이 지역과 같은 곳(예: 방콕 안의 방콕)이면 그 안의 구·군으로 한 단계 더 내려갑니다.
//   ids: 주소가 없고 좌표만 있는 골프장(골프세이버스 등)은 좌표로 확인한 값을 골프장 번호로 적어 둡니다.
// 지역 이름과 같은 값(방콕 > 방콕, 싱가포르 > 싱가포르)은 붙이지 않아요.
import { readFileSync } from 'node:fs';

const PL = JSON.parse(readFileSync(new URL('../collectors/geo/overseas-places.json', import.meta.url), 'utf8'));
const CJK = /[぀-鿿가-힯]/;
// 성조·악센트를 떼고(베트남어 Đà Nẵng → da nang) 글자·숫자·한자·한글만 남겨 공백 하나로 잇습니다.
export const normPlace = (s = '') => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
  .replace(/[^a-z0-9぀-鿿가-힯]+/g, ' ').trim();
const prep = (list = []) => list.map(([ko, al, parent]) => [ko, [...new Set(al.flatMap((a) => { const n = normPlace(a); return CJK.test(n) ? [n.replace(/ /g, '')] : [n, n.replace(/ /g, '')]; }))], parent]);
const TABLE = {};
for (const [cc, v] of Object.entries(PL)) {
  if (cc === 'ids' || cc === 'ids_en' || cc.startsWith('_')) continue;
  // 아래 단계(d)의 구·군 이름도 그 위 단계(p)를 찾는 별칭으로 씁니다(주소에 '도이로'만 있고 '치앙마이'가 없을 때).
  const p = v.p.map(([ko, al, parent]) => [ko, [...al, ...(v.d?.[ko] || []).flatMap(([, a]) => a)], parent]);
  TABLE[cc] = { first: !!v.first, home: v.home, else: v.else, ralias: v.ralias, chain: new Set(v.chain || []), up: Object.fromEntries(Object.entries(v.d || {}).flatMap(([k, l]) => l.map(([ko]) => [ko, k]))), p: prep(p), d: Object.fromEntries(Object.entries(v.d || {}).map(([k, l]) => [k, prep(l)])) };
}

// 주소 글자 하나에서 별칭이 나온 맨 뒤 위치(0~1). 중국·대만 주소는 큰 곳부터 적어서(省→市→区) 맨 앞 위치를 봅니다(first). 영어는 낱말 단위로, 한자·한글은 글자 그대로 찾습니다.
function posIn(t, a, first) {
  if (CJK.test(a)) { const i = first ? t.replace(/ /g, '').indexOf(a) : t.replace(/ /g, '').lastIndexOf(a); return i < 0 ? -1 : i / Math.max(1, t.replace(/ /g, '').length); }
  const s = ` ${t} `, i = first ? s.indexOf(` ${a} `) : s.lastIndexOf(` ${a} `);
  return i < 0 ? -1 : i / Math.max(1, s.length);
}
function best(list, texts, first) {
  let top = null;
  list.forEach(([ko, al, parent], order) => {
    let score = 0;
    for (const t of texts) { const ps = al.map((a) => posIn(t, a, first)).filter((x) => x >= 0); const p = ps.length ? (first ? Math.min(...ps) : Math.max(...ps)) : -1; if (p >= 0) score += 1 + (first ? 1 - p : p); }
    if (score > 0 && (!top || score > top.score + 1e-9)) top = { ko, score, order, parent };
  });
  return top;
}

// country: 나라 코드, area: '태국 > 방콕', texts: 예약처 주소들, ids: 골프장 번호들(sea-gs-…)
// 돌려주는 값: { sub: '빠툼타니', region: '퀸즐랜드주' }. region 은 주소로 확인한 지역이 예약처 지역과 다를 때만 있어요
// (호주·뉴질랜드: 예약처가 다른 주로 잘못 넣은 골프장, 예: 시드니의 세인트 마이클스가 빅토리아주로 와 있던 문제).
export function overseasPlace(country, area, texts, ids = []) {
  const parts = String(area || '').split(' > ');
  const orig = parts[parts.length - 1] || '';
  let region = orig;
  const sameAs = (reg) => {
    // '광둥(광동) Guangdong'·'홍콩 Hong Kong'처럼 영문·한자음이 붙은 지역도 같은 이름으로 봅니다. '푸켓·사무이'처럼 두 곳을 묶은 지역은
    // 그중 어디인지 알려 주는 게 도움이 돼서 '사무이'를 붙여요.
    const bits = new Set([reg, reg.replace(/\s+[A-Za-z][A-Za-z ]*$/, ''), reg.replace(/\(.*$/, '').trim()].filter(Boolean));
    return (v) => !v || v === reg || bits.has(v) || bits.has(v.replace(/\(.*$/, ''));
  };
  const T = TABLE[country];
  // 같은 곳을 예약처마다 다른 단위로 부르는 지역(말레이시아 '코타키나발루' 지역 = 사바 주 > 코타키나발루)은 하나로 맞춰요.
  let alias = '';
  if (T?.ralias?.[region]) [region, alias] = T.ralias[region];
  // 시·군 찾기: 좌표만 있는 골프장은 id 표, 나머지는 주소에서.
  let name = '', top = null;
  for (const id of ids) if (PL.ids?.[id]) { name = PL.ids[id]; break; }
  if (!name && T) {
    const ts = texts.filter(Boolean).map(normPlace).filter(Boolean);
    top = ts.length ? best(T.p, ts, T.first) : null;
    if (top) {
      const sub = T.d[top.ko] ? best(T.d[top.ko], ts, T.first) : null;
      // chain 도시(다낭 등)는 '다낭 > 응우한썬'처럼 도시 이름까지 함께 보여 줘요(사용자 요청 2026-12-10).
      name = sub ? (T.chain.has(top.ko) && !sameAs(region)(top.ko) ? `${top.ko} > ${sub.ko}` : sub.ko) : top.ko;
    }
  }
  if (!name) name = alias;
  // 지역 바로잡기: 호주·뉴질랜드는 주소의 주·지역(parent). 그 밖은 home 표(시·군이 속할 수 있는 사이트 지역들. 중국은 한자음 키):
  // 목록에 없는 지역에 들어가 있으면 첫 번째 지역으로 옮겨요. 표에 없는 곳은 else('기타 지역')가 맞는 자리예요(태국·베트남).
  // 기준(2026-12-10 사용자: '다낭·호이안에 너무 먼 골프장'): 지역 이름에 든 도시에서 차로 2시간(약 120km) 안쪽만 그 지역.
  let fix = top?.parent && top.parent !== region ? top.parent : '';
  if (!fix && T?.home && name) {
    const head = name.split(' > ')[0];
    const H = T.home[name] || T.home[head] || T.home[top?.ko || T.up[head]];
    const ok = (r) => region === r || region.includes(`(${r})`) || region.split(/[ (]/)[0] === r;
    if (H && !H.some(ok)) fix = H[0];
    else if (!H && T.else && region !== T.else) fix = T.else;
  }
  if (fix) region = fix;
  // 구·군까지 찾았는데 그게 지역 이름과 같으면(후아힌 > 후아힌) 더 붙이지 않아요.
  const out = sameAs(region)(name) ? '' : name;
  return region !== orig ? { sub: out, region } : { sub: out };
}

// 같은 골프장의 예약처마다 주소 자세함이 달라요(바이골프 'Lam Dong' vs 골프부킹 'Đà Lạt, Lâm Đồng').
// 카드를 묶을 때 구·시(d 목록)까지 찾은 값을 도·성 이름보다 먼저 고르도록 자세함 점수를 줍니다.
export function subRank(country, v) {
  const T = TABLE[country];
  if (!T || !v) return 0;
  if (v.includes(' > ')) return 3;
  return Object.values(T.d).some((l) => l.some((x) => x[0] === v)) ? 2 : 1;
}

// 영어 화면용 시·군 이름(사용자 요청 2026-12-10: 자동 로마자 'Ppeuranburi'가 어색함). 화면에 쓰인 이름만 골라 { 한국어: English } 로 돌려줘요.
export function subEnglish(courses) {
  const out = {};
  for (const c of courses) {
    if (!c.sub) continue;
    for (const part of c.sub.split(' > ')) {
      if (out[part]) continue;
      const en = PL[c.country]?.en?.[part] || PL.ids_en?.[part];
      if (en) out[part] = en;
    }
  }
  return out;
}
