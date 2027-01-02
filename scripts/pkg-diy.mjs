// 패키지 모아보기: 상품마다 "항공 + 골프를 직접 예약하면 얼마"를 미리 계산해 packages.json 에 붙여요(알파 전용).
//  - 항공: 아비아세일즈(Travelpayouts) '최근 검색가' 직항 우선, 가는 편·오는 편 합(server/flight.mjs 와 같은 방법, 원화로만 받음).
//  - 골프: 티고다에서 모은 캐디·카트 포함 1인 가격(calc/prices.json)의 중간값 × 라운드 수. 상품명에 골프장이 있으면 그 골프장, 없으면 그 지역 골프장 전체.
//  - 호텔·차량·식사는 계산하지 않아요(호텔 가격을 가져올 곳이 아직 없음). 그래서 '원가'가 아니라 '항공+골프'로만 보여요.
//  - 계산할 수 없는 건 빈칸으로 둬요(지역·라운드 수를 모르거나, 그 날짜 골프 가격이 없거나, 항공 가격이 없을 때).
// 사용: TRAVELPAYOUTS_TOKEN=... node scripts/pkg-diy.mjs packages.json alpha/calc
import { readFileSync, writeFileSync } from 'node:fs';
import { catalogOf, parsePackage, GROUP_CODES, REGION_KEY, regionOf, playDatesOf, golfTable, addDays } from '../prototype/calc/engine.mjs';
import { flightQuote, stats as airStats } from '../server/flight.mjs';
import { incExc, stayNames } from './pkg-text.mjs';
import { parseFees2 } from '../collectors/packages/localfee.mjs';

const [src, dir] = process.argv.slice(2);
const j = JSON.parse(readFileSync(src, 'utf8'));
const IDX = JSON.parse(readFileSync(`${dir}/prices.json`, 'utf8'));
const FEES = JSON.parse(readFileSync(`${dir}/fees.json`, 'utf8'));
const CAT = catalogOf(IDX);
const TITLE_KEY = { '[위해]': 'weihai', '[청도]': 'qingdao', '중국 청도': 'qingdao', 동경: 'tokyo', 라오스: 'vientiane', 하이난: 'haikou', 하와이: 'honolulu', 차층사오: 'bangkok', 나콘파톰: 'bangkok' };
const have = new Set(IDX.dates);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const soon = addDays(today, 7);
const months = []; { const t = new Date(`${today}T00:00:00Z`); for (let k = 0; k < 6; k++) months.push(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + k, 1)).toISOString().slice(0, 7)); }

// 그 달 출발일: 15일. 15일 일정의 골프 가격이 없으면, 그 달 안에서 라운드 날이 모두 가격표에 있는 가장 늦은 출발일. 없으면 그 달은 계산 안 함.
function depOf(m, rounds, nights) {
  const ok = (d) => d >= soon && d.startsWith(m) && playDatesOf(d, rounds, nights).every((x) => have.has(x));
  if (ok(`${m}-15`)) return `${m}-15`;
  for (let d = 28; d >= 1; d--) { const s = `${m}-${String(d).padStart(2, '0')}`; if (ok(s)) return s; }
  return null;
}

let n = 0, nAir = 0;
// 호텔: Xotelo(트립어드바이저 OTA 요금, 무료·키 없음) 2인 1실 1박 요금(달러, 세금 전). 아고다 요금이 있으면 아고다, 없으면 가장 싼 곳. 2027-01-02 사용자: 아고다 승인 전까지 이걸로.
const HJ = JSON.parse(readFileSync(new URL('../prototype/calc/pkg-hotels.json', import.meta.url), 'utf8'));
const HMAP = HJ.hotels; const HEN = HJ.en || {};
// 여행사 호텔 정보 창의 영문 이름(한진 '한글(English)', 노랑풍선 숙소 창). 'Hotel Route Inn Ube / ホテル…'처럼 뒤에 붙은 건 떼요.
const enKey = (c, en) => c + '|' + String(en || '').split(/\s*\/\s*/)[0].replace(/\s+/g, ' ').trim().toLowerCase();
const hotelCache = new Map(); let nHotelQ = 0, nHotelOk = 0;
const hotelQuote = async (key, ci, co) => { const k = `${key}|${ci}|${co}`; if (!hotelCache.has(k)) { nHotelQ++; let v = null;
  try { const r = await fetch(`https://data.xotelo.com/api/rates?hotel_key=${key}&chk_in=${ci}&chk_out=${co}&currency=USD&adults=2`, { signal: AbortSignal.timeout(20000) }); const j = await r.json(); const rs = (j && j.result && j.result.rates) || [];
    const ag = rs.find((q) => q.code === 'Agoda'); const mn = rs.length ? rs.reduce((a, b) => (b.rate < a.rate ? b : a)) : null; const pick = ag || mn; if (pick) { v = { usd: pick.rate, src: pick.name, agoda: !!ag, n: rs.length }; nHotelOk++; } } catch {}
  hotelCache.set(k, v); await new Promise((r) => setTimeout(r, 200)); } return hotelCache.get(k); };
const legsCache = new Map(); let nFlex = 0;
const quote = async (to, dep, ret) => { const k = `${to}|${dep}|${ret}`; if (!legsCache.has(k)) { legsCache.set(k, await flightQuote({ to, dep, ret }).catch(() => null)); await new Promise((r) => setTimeout(r, 150)); } return legsCache.get(k); };
// 카드 맨 앞에 짧게 보여 줄 상품 정보(2026-12-25 사용자: 어디 골프장, 어디 호텔, 어느 항공인지 앞에 간단히).
// 상품 설명에 적힌 것만 써요. 못 찾으면 비워 두고 화면에는 '설명에 없음'으로 보여요.
const AIRLINES = [['대한항공', 'KE'], ['아시아나', 'OZ'], ['제주항공', '7C'], ['진에어', 'LJ'], ['티웨이', 'TW'], ['에어부산', 'BX'], ['에어서울', 'RS'], ['이스타', 'ZE'], ['에어프레미아', 'YP'], ['비엣젯', 'VJ'], ['베트남항공', 'VN'], ['타이항공', 'TG'], ['필리핀항공', 'PR'], ['세부퍼시픽', '5J'], ['에어아시아', 'Z2'], ['중국동방', 'MU'], ['동방항공', 'MU'], ['남방항공', 'CZ'], ['샤먼항공', 'MF'], ['산동항공', 'SC'], ['캐세이', 'CX'], ['싱가포르항공', 'SQ'], ['말레이시아항공', 'MH'], ['가루다', 'GA'], ['라오항공', 'QV'], ['피치', 'MM'], ['에어로케이', 'RF'], ['파라타', 'WE']];
const CODE2 = Object.fromEntries(AIRLINES.map(([n, c]) => [c, n]));
// '시내 특급 호텔', '신기한 컨셉의 호텔'처럼 이름이 아닌 설명은 빼요.
const HOTEL_DESC = /['"‘’“”]|시내|중심가|특급|일정|지역|컨셉|위치|편의|근교|인근|공항|[가-힣](의|한|은|는|된)\s/;
const HOTEL_JUNK = /(→|->|항공|일차|이동|취소|변경|환불|미팅|성급|:|탑승|식사|석식|중식|조식|호텔식|셔틀|도착|출발|체크|투숙|으로|인접|근처|주변|부근|등급|동급|또는|예정|^호텔$|^리조트$|업그레이드|^[성급]\s|제공|불포함)/;
let nHotel = 0, nAirName = 0, nGolf = 0;
for (const x of j.items) {
  const t = x.title + '\n' + (x.txt || '');
  let p = null; try { p = parsePackage(t, CAT, new Date(), { countries: GROUP_CODES[x.country] || null, hint: x.title }); } catch {}
  const stay = stayNames(t);
  const hotels = [...stay, ...(p?.hotels || []).map((h) => h.replace(/\s+/g, ' ').trim().replace(/^POINT\s*\d+\.?\s*/i, '').split(/\s[-–~]\s/).pop().replace(/^[&,·+\s]+/, '').replace(/\s*\(.*$/, '').trim())].filter((h) => !HOTEL_DESC.test(h)).filter((h) => h.length >= 4 && h.length <= 30 && !HOTEL_JUNK.test(h)).filter((h, i, a) => a.indexOf(h) === i).slice(0, 3);
  const air = [...new Set([...AIRLINES.filter(([n]) => t.includes(n)).map(([n]) => n === '동방항공' ? '중국동방' : n), ...(p?.flights || []).map((f) => CODE2[f.slice(0, 2)]).filter(Boolean)])].slice(0, 2);
  // 골프장 이름 안에 다른 골프장 이름이 들어 있으면(방사이 컨트리클럽 ⊃ 사이 골프 클럽) 짧은 쪽은 잘못 찾은 것이라 빼요.
  const core = (n) => n.replace(/(골프|컨트리|클럽|리조트|앤|엔|CC|GC|C\.C|G\.C|&|\s)/gi, '');
  const golf0 = [...new Set((p?.courses || []).map((c) => c.name))];
  const golf = golf0.filter((g) => !golf0.some((h) => h !== g && core(h).includes(core(g)) && core(h) !== core(g)));
  // 가격표에 있는 골프장 + 가격표에 없지만 설명에 'OO CC'로 적힌 골프장을 모두 보여요(2027-01-01 사용자: 골프장 전부 표기).
  const GEN = /^(카트|방콕|파타야|하롱|하노이|다낭|나트랑|호치민|세부|클락|푸켓|치앙마이|인터내셔널|로얄|로열|골프|FLC|명문|국제|시내)$/i;
  // 가격표 이름과 한 글자만 다른 표기(람차방 ↔ 랭차방)도 같은 골프장으로 봐요.
  const near = (r, g) => { const a = core(r), b = core(g); if (b.includes(a) || a.includes(b)) return true; if (a.length < 3) return false; const p = [...b].slice(0, [...a].length); let d = 0; [...a].forEach((ch, i) => { if (p[i] !== ch) d++; }); return p.length === [...a].length && d <= 1; };
  const raw = [...new Set((p?.unmatched || []).map((n) => n.replace(/\s*(CC|GC|C\.C|G\.C)$/i, '').trim()))].filter((n) => n.length >= 2 && !GEN.test(n) && !golf.some((g) => near(n, g))).map((n) => n + ' CC');
  const inc = p?.includes || {};
  const ie = incExc(x.txt || '');
  // 같은 호텔을 한글·영문으로 두 번 적은 경우('사파야 호텔', '로터스밸리 SAPPAYA HOTEL')는 한글 이름 하나만 남겨요.
  if (!stay.length && hotels.length === 2 && /[가-힣]/.test(hotels[0]) && /[A-Za-z]{4,}/.test(hotels[1])) hotels.splice(1, 1);
  // 같은 호텔의 다른 표기('아카라 호텔', '신상 아카라 호텔', 'Akara Hotel')는 하나로: 꾸밈말을 떼고, 한글 이름이 있으면 영문만인 이름은 빼고, 다른 이름에 들어 있는 이름은 합쳐요.
  { const hk = (h) => h.replace(/^(신상|신규|신축|특급|최고급|\d성급?)\s+/, '').replace(/\s/g, '').toLowerCase();
    let hs = hotels.map((h) => h.replace(/^(신상|신규|신축|특급|최고급|\d성급?)\s+/, ''));
    if (hs.some((h) => /[가-힣]/.test(h))) hs = hs.filter((h) => /[가-힣]/.test(h));
    hs = hs.filter((h, i) => hs.findIndex((o) => hk(o) === hk(h)) === i).filter((h) => !hs.some((o) => o !== h && hk(o) !== hk(h) && hk(h).includes(hk(o).replace(/(호텔|리조트)$/, '')) && hk(h).length > hk(o).length));
    hotels.splice(0, hotels.length, ...hs); }
  // 2027-01-02: 여행사 호텔 정보 창의 이름이 있으면 그걸 먼저 써요(설명 글에서 뽑은 이름보다 정확해요).
  if (x.hotelInfo?.length) { const info = x.hotelInfo.map((h) => h.ko).filter((h, i, a) => h && a.indexOf(h) === i); hotels.splice(0, hotels.length, ...info, ...hotels.filter((h) => !info.some((k) => k.replace(/\s/g, '') === h.replace(/\s/g, '')))); hotels.length = Math.min(hotels.length, 3); }
  x.hotels = hotels;
  // 2027-01-02: 불포함 필수 비용을 다시 읽어요(상세 글 + 불포함 목록). 못 읽으면 수집 때 값을 그대로 둬요. 금액 없는 비용은 unpriced로.
  { const f2 = parseFees2(x.txt || '', ie.exc); if (f2 && (f2.fees.length || f2.unpriced.length)) { x.fees = f2.fees; x.unpriced = f2.unpriced; } }
  // 라운드 수를 못 읽은 상품('무제한 라운드' 등)은 N일 일정에서 첫날·마지막 날을 빼고 하루 18홀로 추정해요(화면에 '추정' 표시).
  if (!x.rounds && x.days >= 3) x.rounds = { rounds: x.days - 2, holes: 18, est: true };
  // 호텔 성급·위탁 수하물 kg: 상품 설명에 적힌 것만. 여러 값이면 범위로.
  { const txt = x.title + '\n' + (x.txt || '').slice(0, 12000);
    const kg = [...new Set([...txt.matchAll(/(?:위탁\s*수하물|무료\s*수하물|수하물|위탁)[^\n]{0,40}?(\d{2})\s*kg/gi)].map((m) => +m[1]).filter((n) => n >= 10 && n <= 40))].sort((a, b) => a - b);
    const st = []; for (const h of hotels) { const k = h.replace(/\s*(호텔|리조트)$/, ''); const i = txt.indexOf(k); if (i < 0) continue; const w = txt.slice(Math.max(0, i - 30), i + k.length + 40); const m = w.match(/([3-5])\s*성(?:급)?(?![가-힣]*\s*호텔\s*(?:업그레이드|변경))/); if (m) st.push(+m[1]); }
    if (!st.length) { const m = x.title.match(/([3-5])\s*성급/); if (m) st.push(+m[1]); }
    x.bagKg = kg.length ? kg : null; x.stars = st.length ? Math.max(...st) : null;
    // 한진관광은 숙박정보 칸에 호텔마다 별 아이콘을 달아 둬서 그걸 먼저 써요.
    const hs = (x.hotelInfo || []).map((h) => h.stars).filter((n) => n > 0); if (hs.length) { x.stars = Math.max(...hs); x.starSrc = '여행사 숙박정보의 별 표시 기준'; } }
  x.facts = { golf, golfIds: [...new Set((p?.courses || []).map((c) => c.id))], golfMore: 0, golfRaw: raw, hotel: hotels, air,
    incl: ie.inc.slice(0, 8), excl: ie.exc.slice(0, 6), bagKg: x.bagKg, stars: x.stars, starSrc: x.starSrc,
    inc: { transfer: inc.transfer ?? null, breakfast: inc.breakfast ?? null, lunch: inc.lunch ?? null, guide: inc.guide ?? null } };
  if (hotels.length) nHotel++; if (air.length) nAirName++; if (golf.length || raw.length) nGolf++;
}
console.log('상품 정보: 골프장', nGolf, '· 호텔', nHotel, '· 항공사', nAirName, '/', j.items.length);
for (const [s, c] of Object.entries(j.items.reduce((a, x) => { const f = x.facts; a[x.seller] ||= [0, 0, 0, 0]; a[x.seller][0]++; if (f.golf.length || f.golfRaw.length) a[x.seller][1]++; if (f.hotel.length) a[x.seller][2]++; if (f.air.length) a[x.seller][3]++; return a; }, {}))) console.log('  ', s, '골프장', c[1], '호텔', c[2], '항공', c[3], '/', c[0]);
for (const x of j.items.filter((x) => /아유타야 프리미엄/.test(x.title)).slice(0, 1)) console.log('확인용 아유타야', JSON.stringify({ golf: x.facts.golf, raw: x.facts.golfRaw, hotel: x.facts.hotel, incl: x.facts.incl, excl: x.facts.excl, len: (x.txt || '').length }));
console.log('상품 정보 예시', JSON.stringify(j.items.slice(0, 400).filter((_, i) => i % 25 === 0).map((x) => [x.seller, x.title.slice(0, 24), x.facts.golf.concat(x.facts.golfRaw), x.facts.hotel, x.facts.air, x.facts.inc])));
for (const x of j.items) {
  // '5/6일'처럼 박 수가 안 정해진 상품은 가장 짧은 일정(N일 - 2박)으로 계산하고 화면에 '추정'이라고 적어요.
  const rounds = x.rounds?.rounds; const nights = x.nights || (x.days >= 3 ? x.days - 2 : null); const nEst = !x.nights;
  if (!rounds || !nights || !(x.price > 0)) continue;
  // 상품명에만 쓰는 말(나라 이름·섬 이름): 골프장 지역 이름에 쓰면 다른 도시까지 묶여서 여기서만 봐요.
  const key = Object.keys(REGION_KEY).find((k) => x.title.includes(k)); const tkey = !key && Object.keys(TITLE_KEY).find((k) => x.title.includes(k));
  const region = key ? REGION_KEY[key] : tkey ? TITLE_KEY[tkey] : '';
  const ap = FEES.airports?.[region]; if (!region || !ap) continue;
  // 상품명 + 상세 설명 첫머리에서 골프장 이름을 찾아요. 찾으면 그 골프장 가격, 못 찾으면 지역 골프장 중간값(지역 추정).
  const p = parsePackage(x.title + '\n' + (x.txt || ''), CAT, new Date(), { countries: GROUP_CODES[x.country] || null, hint: x.title });
  const named = p.courses.filter((c) => { const e = CAT.find((k) => k.id === c.id); return e && regionOf(e.area, e.sub) === region; });
  // 상품이 골프장 이름을 댔는데 그 골프장 가격이 하나도 없으면 지역 평균으로 채우지 않아요(2027-01-02 옌바이 사례: 먼 리조트를 하노이 평균으로 계산).
  const nNamed = (x.facts?.golf?.length || 0) + (x.facts?.golfRaw?.length || 0);
  if (!named.length && nNamed) { x.diyWhy = 'nogolf'; continue; }
  const pool = named.length ? named : CAT.filter((c) => regionOf(c.area, c.sub) === region && (!GROUP_CODES[x.country] || GROUP_CODES[x.country].includes(c.country)));
  if (!pool.length) continue;
  const out = {};
  for (const m of months) {
    const dep = depOf(m, rounds, nights); if (!dep) continue;
    const rows = golfTable({ courses: pool, playDates: playDatesOf(dep, rounds, nights), index: IDX });
    // 라운드마다 그 날 가격이 있는 골프장들의 중간값. 대체 날짜(sub)는 쓰지 않아요.
    let golf = 0, ok = true;
    for (const r of rows) { const v = r.cells.filter((c) => c.best && c.best.date === r.date).map((c) => c.best.krw); if (!v.length) { ok = false; break; } golf += median(v); }
    if (!ok) continue;
    // 하루에 두 번 치는 상품(1일 36홀 × 3일 = 6회)은 그 날 18홀 가격을 라운드 수만큼 곱해요(36홀 할인 여부는 몰라서 18홀 가격 × 2).
    const per = rows.length && rounds > rows.length ? rounds / rows.length : 1; golf *= per;
    const ret = addDays(dep, x.days ? x.days - 1 : nights);
    let f = await quote(ap, dep, ret); let flex = null;
    // 2027-01-02 사용자: 그 날짜 항공 가격이 없으면 출발일 앞뒤 3일(같은 일정 길이) 최근 검색가의 중간값. 최저가는 쓰지 않아요(직접 예약이 싸 보이지 않게). 화면에 '비슷한 날짜 기준'.
    if (!(f && f.ok)) { const vs = [];
      // 6개 날짜를 한꺼번에 물어요(하나씩 물으면 계산 단계 15분을 넘겨요, 2027-01-02).
      const gs = await Promise.all([-3, -2, -1, 1, 2, 3].map((d) => quote(ap, addDays(dep, d), addDays(ret, d))));
      gs.forEach((g, i) => { if (g && g.ok) vs.push({ d: i, g }); });
      if (vs.length) { vs.sort((a, b) => a.g.total - b.g.total); const mid = vs[Math.floor(vs.length / 2)]; f = mid.g; flex = { n: vs.length, lo: vs[0].g.total, hi: vs[vs.length - 1].g.total }; nFlex++; } }
    const air = f && f.ok ? f.total : null;
    out[m] = { dep, ret, ap, golf: Math.round(golf / 1000) * 1000, nGolf: pool.length, named: !!named.length, cov: named.length ? [new Set(named.map((c) => c.id)).size, Math.max(nNamed, new Set(named.map((c) => c.id)).size)] : undefined, perDay: per > 1 ? per : undefined, nEst: nEst || undefined, nights, air: air ? Math.round(air / 1000) * 1000 : null, direct: f?.ok ? !!(f.out?.direct && f.back?.direct) : null, flex: flex || undefined };
    if (air) nAir++;
    // 상품 호텔(첫 번째로 키가 있는 호텔)의 숙박 요금: 도착일부터 N박.
    const hk = (x.hotelInfo || []).map((h) => [h.ko, HEN[enKey(x.country, h.en)]]).find(([, v]) => v) || (x.facts?.hotel || []).map((h) => [h, HMAP[x.country + '|' + h]]).find(([, v]) => v);
    if (hk) { const q = await hotelQuote(hk[1].key, dep, addDays(dep, nights)); if (q) out[m].hotel = { ...q, ko: hk[0], name: hk[1].name, qd: today, ci: dep, co: addDays(dep, nights) }; }
  }
  if (Object.keys(out).length) { x.diy = out; n++; }
}
writeFileSync(src, JSON.stringify(j));
console.log('호텔 요금 조회', nHotelQ, '번 · 요금 받음', nHotelOk);
console.log('직접 예약(항공+골프) 계산', n, '개 상품 · 항공 가격 있는 달', nAir, '· 항공 조회', legsCache.size, '· 비슷한 날짜로 채운 달', nFlex, '· 다시 물음', airStats.retry, '· 끝내 실패', airStats.fail, process.env.TRAVELPAYOUTS_TOKEN ? '' : '(항공 토큰 없음: 골프만)');
