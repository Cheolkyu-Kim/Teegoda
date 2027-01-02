// 수집기 결과(data/*.json)를 프로토타입이 읽는 하나의 가벼운 JSON으로 합칩니다.
// 사용법: node scripts/build-prototype-data.mjs --date 2026-12-05 --in data --out prototype/data
import { localOnlyPlan } from './local-only.mjs';
import { groupFee } from './group-fee.mjs';
import { fixBgCountry } from './bg-country.mjs';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { gogolfCard, baygolfCard, flightgolfCard, teetimesvnCard, gbvietnamCard, bookgolfvnCard, agencyCard, AGENCY, DROPPED } from './new-sources.mjs';
import { localizeOverseas } from './overseas-names.mjs';
import { baigolfFee, feeNote, BOOKING_FEES } from './booking-fee.mjs';
import { overseasPlace } from './overseas-sub.mjs';
import { localizeJP, translatePlan, summarizeCancel, IC_DIST, ageOf, jpAreaWithCity, jpGoraMatcher } from './jp-ko.mjs';
const GD_SKIP = new Set(['golfdigg-testing-shop', 'topgolf-thailand']);
const GR_EN = JSON.parse(await readFile(new URL('../collectors/rakuten-gora/overseas-names.json', import.meta.url), 'utf8').catch(() => '{}'));
// 라쿠텐 GORA 해외 골프장 한국어 이름(태국·베트남 밖, 이름이 가타카나로만 오는 하와이·괌 등). 영어 원명은 GR_EN.
const GR_KO = JSON.parse(await readFile(new URL('../collectors/rakuten-gora/overseas-names-ko.json', import.meta.url), 'utf8').catch(() => '{}'));
// 라쿠텐 GORA 해외 지역 이름(일본어) → 한국어.
const GR_AREA = { オアフ: '오아후', ハワイ島: '하와이섬', マウイ: '마우이', カウアイ: '카우아이', グアム: '괌', サイパン: '사이판', テニアン: '티니안', ロタ: '로타', ラスベガス: '라스베이거스', ロサンゼルス: '로스앤젤레스', サンディエゴ: '샌디에이고', パームスプリングス: '팜스프링스' };
const grArea = (ja, country) => GR_AREA[ja] || (country === 'GU' ? '괌' : country === 'MP' ? '사이판' : ja);
const GD_KO = JSON.parse(await readFile(new URL('../collectors/golfdigg/ko-names.json', import.meta.url), 'utf8').catch(() => '{}'));
// 바이골프 골프장 고객 평가(주 1회 갱신, .github/workflows/baigolf-ratings.yml → baigolf-ratings 브랜치). { 골프장 번호: { r: 평점, n: 평가 수 } }
// 공개 저장소의 그 브랜치 파일을 읽고, 못 읽으면(오프라인 등) --bg-ratings 로 준 파일, 그것도 없으면 평점 없이 만듭니다.
const BG_JP_NAMES = JSON.parse(await readFile(new URL('../collectors/geo/jp-bg-names.json', import.meta.url), 'utf8')).names;
const BG_RATE = await (async () => {
  try {
    if (process.argv.includes('--bg-ratings')) return JSON.parse(await readFile(process.argv[process.argv.indexOf('--bg-ratings') + 1], 'utf8')).courses || {};
    const r = await fetch('https://raw.githubusercontent.com/cheolkyu-kim/teegoda/baigolf-ratings/ratings.json', { signal: AbortSignal.timeout(10000) });
    return r.ok ? (await r.json()).courses || {} : {};
  } catch { return {}; }
})();

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const inDir = args.in ?? 'data';
const outDir = args.out ?? 'prototype/data';
const date = args.date;

// 파일 이름에 다른 날짜가 적힌 원본은 읽지 않습니다(어차피 아래에서 건너뛰는 행이라 결과는 같고 훨씬 빨라요). 더블이글 파일 이름의 날짜는 받은 날이라 그대로 읽어요.
const otherDay = (f) => { const m = path.basename(f).match(/\d{4}-\d{2}-\d{2}/); return date && m && m[0] !== date && !/^doubleeagle/.test(path.basename(f)); };
const files = (await readdir(inDir, { recursive: true })).filter((f) => f.endsWith('.json') && !/raw-sample/.test(f) && !otherDay(f));
const courses = new Map();
// 더블이글 지역명(예: "경기 파주시")을 티스캐너 지역 체계(예: "경기북부 > 파주")로 맞춥니다.
const NORTH = /파주|고양|의정부|양주|포천|동두천|연천|가평|남양주|구리|김포|철원/;
const PROV = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북', 강원도: '강원', 강원특별자치도: '강원', 경기도: '경기', 제주특별자치도: '제주', 제주도: '제주' };
// 골프세이버스는 결제 단계에서 결제 금액의 4% 'Processing Fee'(카드 등 결제 처리 수수료)를 더해 받아요
// (2026-12-22 확인: 장바구니→고객 정보 화면, 7,900→+316, 11,850→+474, 2,700→+108바트, 로그인 없이). 1인 금액에 같은 비율로 더합니다(sf, sfr).
// 골프부킹(베트남)도 결제 단계에서 결제 수단별 수수료를 더해요: 해외 카드·Apple/Google/Samsung Pay 3.4%, 베트남 국내 ATM 카드·QR 1.2%
// (2026-12-23 사용자 결제 화면: 9,500,000동 주문에 323,000 / 114,000동). 한국 손님은 해외 카드로 내므로 3.4%를 씁니다.
const GS_FEE_RATE = BOOKING_FEES.golfsavers?.rate ?? 0.04;
const GK_FEE_RATE = BOOKING_FEES['golfbooking-vn']?.rate ?? 0.034;
const TV_FEE_RATE = BOOKING_FEES.teetimesvn?.rate ?? 0.02;
const BG_FEE_RATE = BOOKING_FEES.bookgolfvn?.rate ?? 0.03;
function rateFee(t, price, rate) {
  const base = t.tot ?? price;
  const sf = Math.round(base * rate * 100) / 100;
  return sf > 0 ? { ...t, sf, sfr: Math.round(rate * 1000) / 10 } : t;
}
const gsFee = (t, price) => rateFee(t, price, GS_FEE_RATE);
// 골프세이버스 1인 최종 금액: 포함된 캐디·카트는 0, 없는 서비스(available false)는 0, 필수인데 별도면 그 요금을 더합니다.
// 선택(필수 아님) 서비스는 더하지 않고 표시만 합니다. 별도 필수인데 요금을 모르면 합계를 만들지 않아요.
function gsTotal(r) {
  // 상품 이름(예: '18 Holes + Caddie + Shared Cart')이 포함 항목의 기준이에요. 구조화된 값이 false 로 와도 이름에 있으면 포함으로 봅니다
  // (2026-12-08 사용자 확인: 바탐 아일랜드 CC·임피안 GCC 가 이름엔 캐디·카트가 있는데 '기준 다름'으로 빠졌던 문제).
  const pn = String(r.productName || '');
  if (!/no\s+caddie|without\s+caddie|excl/i.test(pn) && /\+\s*(shared\s+|own\s+)?caddie/i.test(pn)) r = { ...r, caddie: true };
  if (!/no\s+(golf\s+)?(cart|buggy)|without\s+(golf\s+)?(cart|buggy)|excl/i.test(pn) && /\+\s*(shared\s+|single\s+|private\s+|own\s+)?(golf\s+)?(cart|buggy)/i.test(pn)) r = { ...r, cart: true };
  const part = (inc, avail, req, fee) => (inc ? { v: 0, inc: 1 } : avail === false ? { v: 0, none: 1 } : req ? (fee > 0 ? { v: fee } : null) : avail ? { v: 0, opt: 1 } : null);
  const c = part(r.caddie, r.caddieAvail, r.caddieReq, r.caddieFee), k = part(r.cart, r.cartAvail, r.cartReq, r.cartFee);
  const flags = { ...(r.caddie ? { ci: 1 } : {}), ...(r.cart ? { ki: 1, cart: 1 } : {}) };
  if (!c || !k) return flags;
  return { ...flags, tot: Math.round((r.price + c.v + k.v) * 100) / 100, xc: c.v, ...(k.v ? { xk: k.v } : {}), ...(c.opt ? { co: 1 } : {}), ...(k.opt ? { kop: 1 } : {}) };
}

function toTsArea(region = '') {
  let [prov = '', city = ''] = region.split(/\s+/);
  prov = PROV[prov] ?? prov;
  const c = city.replace(/[시군구]$/, '');
  const top = /경기|서울|인천/.test(prov) ? (NORTH.test(city) ? '경기북부' : '경기남부')
    : /강원/.test(prov) ? (/강릉|속초|양양|고성|동해|삼척|정선|평창|태백/.test(city) ? '강원동부' : '강원서부')
    : /충북/.test(prov) ? '충청북부' : /충남|대전|세종/.test(prov) ? '충청남부'
    : /전북/.test(prov) ? '전라북부' : /전남|광주/.test(prov) ? '전라남부'
    : /경북|대구/.test(prov) ? '경상북부' : /경남|부산|울산/.test(prov) ? '경상남부'
    : /제주/.test(prov) ? '제주' : prov;
  return c ? `${top} > ${c}` : top;
}
// 동남아 지역: 골프딕 위치 글자(예: 'Bangkadi - Pathumthani')와 위도·경도로 한국 골퍼에게 익숙한 지역명으로 나눕니다.
function seaArea(r) {
  const loc = `${r.location || ''} ${r.courseName || ''}`;
  if (r.lng && r.lng > 102 && r.lat && r.lat < 23.5 && !/thailand/i.test(loc) && (r.lng > 105.5 || /vietnam|viet nam|hanoi|hai phong|da nang|hoi an|ho chi minh|saigon|nha trang|phu quoc|dalat|quang/i.test(loc))) {
    const city = r.lat > 19.5 ? '하노이·하이퐁' : r.lat > 14 ? '다낭·호이안' : r.lat > 11.6 ? '나트랑·달랏' : '호치민·푸꾸옥';
    return `베트남 > ${city}`;
  }
  const T = [
    [/phuket|phang ?nga|krabi|samui|surat/i, '푸켓·사무이'], [/chiang ?mai|chiang ?rai|lamphun|lampang/i, '치앙마이'],
    [/hua ?hin|cha[- ]?am|prach[ua]{2}[bp]|phetch?a?buri|petch?a?buri/i, '후아힌'], [/pattaya|chon ?buri|rayong|sattahip|banglamung|si ?racha|bang ?saen/i, '파타야'],
    [/khao ?yai|nakhon ?ratchasima|korat|saraburi|nak[ho]+rn? ?nayok|pak ?chong|prachin/i, '카오야이'], [/kanchanaburi|ratchaburi/i, '깐짜나부리'],
    [/bang ?na|samut ?prakan|samuth?prakarn|samutprakarn|suvarnabhumi|chachoengsao|lat ?krabang|bang ?ph?lee|bang ?phli/i, '방콕'],
    [/bangkok|krung ?thep|pa?thum|patum|nonthaburi|nakhon ?pathom|ayutthaya|samut ?sakhon|rangsit|lam ?luk ?ka|thanyaburi/i, '방콕'],
  ];
  for (const [re, n] of T) if (re.test(loc)) return `태국 > ${n}`;
  return '태국 > 기타 지역';
}
// 바이골프 베트남 주소 → 우리 베트남 지역(골프딕과 같은 이름)
function vnArea(loc = '') {
  const L = [[/hanoi|ha noi|hai phong|haiphong|quang ninh|ha long|halong|vinh phuc|bac ninh|hoa binh|ninh binh|hung yen|thai nguyen/i, '하노이·하이퐁'],
    [/da nang|danang|hoi an|quang nam|hue|thua thien|quang binh|quy nhon|binh dinh/i, '다낭·호이안'],
    [/nha trang|khanh hoa|cam ranh|da lat|dalat|lam dong|phan thiet|binh thuan|mui ne/i, '나트랑·달랏'],
    [/ho chi minh|hcmc|saigon|sai gon|phu quoc|kien giang|vung tau|ba ria|binh duong|dong nai|long an|tay ninh|bien hoa/i, '호치민·푸꾸옥']];
  for (const [re, n] of L) if (re.test(loc)) return `베트남 > ${n}`;
  return '베트남 > 기타 지역';
}
// 골프부킹 주소(성조 뗀 베트남어) → 우리 베트남 지역. 영어 지명 규칙(vnArea)에 없는 북부 성들을 먼저 봅니다.
function gkArea(loc = '') {
  if (/phu tho|yen bai|bac giang|ha nam|hai duong|lao cai|thanh hoa|son tay|luong son|chuong my|dong trieu|binh xuyen|tam dao|soc son|ba vi|me linh|long bien|uong bi|nam dinh/i.test(loc)) return '베트남 > 하노이·하이퐁';
  if (/nghe an|ha tinh|quang tri|quang ngai|cua lo/i.test(loc)) return '베트남 > 다낭·호이안';
  if (/ho tram|xuyen moc|cu chi|thu duc|nhon trach|long thanh|binh chanh/i.test(loc)) return '베트남 > 호치민·푸꾸옥';
  return vnArea(loc);
}
// 골프부킹 포함 항목(영어) → 짧은 우리말
const gkInc = (s = '') => s.replace(/Green Fee/gi, '그린피').replace(/Caddie Fee/gi, '캐디피').replace(/1\/2 Buggy/gi, '카트(2인 1대)').replace(/Buggy/gi, '카트').replace(/\s*&\s*/g, '·');
const bgSkip = [];
// 나라 코드 → 우리말 이름(해외 지역 이름 앞에 붙입니다).
const CNAME = { KH: '캄보디아', LA: '라오스', MM: '미얀마', PH: '필리핀', CN: '중국', MY: '말레이시아', ID: '인도네시아', SG: '싱가포르', TH: '태국', VN: '베트남', JP: '일본', KR: '한국',
  TW: '대만', HK: '홍콩', MO: '마카오', GU: '괌', MP: '사이판', US: '미국', AU: '호주', NZ: '뉴질랜드', GB: '영국', FR: '프랑스', ES: '스페인', PT: '포르투갈', IT: '이탈리아', DE: '독일', AT: '오스트리아', CZ: '체코', HU: '헝가리', SK: '슬로바키아', IE: '아일랜드', TR: '튀르키예', AE: '아랍에미리트', ZA: '남아프리카공화국', MA: '모로코', MN: '몽골', SA: '사우디아라비아', MU: '모리셔스', OM: '오만', LK: '스리랑카' };
// 골프세이버스는 일부 나라를 영어 주소 이름(mauritius 등)으로 보내요. 다른 예약처와 같은 2글자 코드로 바꿉니다.
const GS_COUNTRY = { australia: 'AU', 'saudi-arabia': 'SA', mauritius: 'MU', oman: 'OM', 'sri-lanka': 'LK', 'united-arab-emirates': 'AE' };
// 더블이글 골프장 정보(공식 홈페이지 주소, 지역)를 먼저 읽어 둡니다.
const dir = new Map();
for (const f of files.filter((f) => /doubleeagle-courses/.test(f))) {
  for (const c of JSON.parse(await readFile(path.join(inDir, f), 'utf8'))) dir.set(c.courseId, c);
}
// 골프세이버스 지역 이름(영어) → 우리말
const GS_REGION = {
  'siem reap': '시엠립', 'phnom penh': '프놈펜', 'sihanoukville': '시아누크빌', 'kampot': '캄폿',
  vientiane: '비엔티안', 'luang prabang': '루앙프라방', 'vang vieng': '방비엥', yangon: '양곤', mandalay: '만달레이', bagan: '바간', 'nay pyi taw': '네피도', naypyidaw: '네피도',
  manila: '마닐라', 'metro manila': '마닐라', clark: '클락', 'clark-angeles': '클락', cebu: '세부', boracay: '보라카이', tagaytay: '타가이타이', davao: '다바오', 'subic bay': '수빅', subic: '수빅',
  'kuala lumpur': '쿠알라룸푸르', penang: '페낭', langkawi: '랑카위', 'kota kinabalu': '코타키나발루', johor: '조호르', 'johor bahru': '조호르', malacca: '말라카', melaka: '말라카', 'pahang': '파항',
  bali: '발리', jakarta: '자카르타', bintan: '빈탄', batam: '바탐', lombok: '롬복', bandung: '반둥',
  guangdong: '광둥', hainan: '하이난', shanghai: '상하이', beijing: '베이징', yunnan: '윈난', shenzhen: '선전', 'hong kong': '홍콩',
  singapore: '싱가포르',
  // 태국·베트남·인도네시아는 다른 예약처와 같은 지역 묶음 이름으로 맞춥니다.
  bangkok: '방콕', 'chiang mai': '치앙마이', 'chiang rai': '치앙라이', 'hua hin': '후아힌', 'kanchanaburi river kwai': '깐짜나부리', kanchanaburi: '깐짜나부리',
  'khao lak': '푸켓·사무이', 'khao yai': '카오야이', 'koh samui': '푸켓·사무이', pattaya: '파타야', phuket: '푸켓·사무이',
  dalat: '나트랑·달랏', 'nha trang': '나트랑·달랏', danang: '다낭·호이안', 'halong bay golf courses': '하노이·하이퐁', hanoi: '하노이·하이퐁',
  'ho chi minh': '호치민·푸꾸옥', 'phu quoc island': '호치민·푸꾸옥',
  'batam island': '바탐', bogor: '보고르', surabaya: '수라바야',
  mauritius: '모리셔스', muscat: '무스카트', 'nuwara eliya': '누와라엘리야', 'abu dhabi': '아부다비', dubai: '두바이',
};
// 골프세이버스 상품 이름(영어) → 짧은 우리말. 모르는 말은 그대로 둡니다.
const gsPlan = (n = '') => n.replace(/(\d+)\s*Holes?/gi, '$1홀').replace(/\bShared Cart\b/gi, '2인 1카트').replace(/\bSingle Cart\b/gi, '1인 1카트')
  .replace(/\bCaddie\b/gi, '캐디').replace(/\bCart\b/gi, '카트').replace(/\bBuggy\b/gi, '카트').replace(/\bEarly Start\b/gi, '이른 시간').replace(/\bTwilight\b/gi, '트와일라잇')
  .replace(/\bWeekend\b/gi, '주말').replace(/\bWeekday\b/gi, '평일').replace(/\bLunch\b/gi, '점심').replace(/\s*\+\s*/g, ' · ').trim();
let curRow = null; // 지금 처리 중인 원본 행(해외 골프장 주소를 모아 '지역 > 시·군'을 찾는 데 씁니다)
// 평점은 예약처별로 따로 남깁니다(rsrc: [{ s: 예약처, r: 5점 평점, n: 리뷰 수 }]). 여러 예약처 평점을 섞는 건 scripts/ratings.mjs.
// 자란골프처럼 다른 예약처(라쿠텐 GORA) 골프장에 붙는 경우에도 자란 평점이 따로 남아요.
// 호텔·리조트 숙박객만 예약할 수 있는 플랜(【宿泊者限定】·【宿泊者用】·【提携ホテル宿泊者】·hotel guest only 등)은
// 옵션에는 그대로 두고(숙박객이 예약하고 싶을 수 있어요) guest:1 표시만 붙입니다. 최저가·기간 최저·평소가·할인 계산에서는 뺍니다.
// (사용자 요청 2026-12-16, 모든 예약처 같은 기준.) 숙박이 포함된 패키지(宿泊パック·宿泊付)는 누구나 예약할 수 있어 해당하지 않아요.
const GUEST_ONLY = /宿泊者(?!特典)|宿泊(客|者)様|ご宿泊の?(方|お客様)|ホテル(ご)?宿泊(の方|者|客)|(hotel|resort|in-?house|staying)\s*guests?(\s*only)?|투숙객|숙박객|住客|入住客|房客/i;
const guestOnly = (o) => GUEST_ONLY.test([o.plan, o.planJa, o.note].filter(Boolean).join(' '));
const add = (key, base, offer) => {
  if (offer && guestOnly(offer)) offer.guest = 1;
  if (!courses.has(key)) courses.set(key, { ...base, offers: [] });
  const c = courses.get(key);
  if (base.rating > 0 && offer?.site) {
    c.rsrc ||= [];
    if (!c.rsrc.some((x) => x.s === offer.site)) c.rsrc.push({ s: offer.site, r: base.rating, ...(base.ratingCount > 0 ? { n: base.ratingCount } : {}) });
  }
  c.offers.push(offer);
  if (curRow && base.country !== 'KR' && base.country !== 'JP') {
    c._txt ||= new Set();
    for (const f of ['address', 'addressAscii', 'location']) if (typeof curRow[f] === 'string' && curRow[f].trim() && c._txt.size < 6) c._txt.add(curRow[f].trim());
  }
};

const accordia = [];
const jalan = [];
// 현지 주민·현지인 전용 요금 거르기(2026-12-10). 티고다 손님은 한국인(외국인)이라, 같은 기준(외국인이 예약할 수 있는 1인 요금)으로만 비교합니다.
// 바이골프 서비스 아이콘 중 현지인 전용(예: '태국인 전용').
const localOnlyService = (sv) => Array.isArray(sv) && sv.some((x) => /인 전용|국인 전용|현지인|거주자|居民|本地人|国人专享|國人/.test(x || ''));
const localOnlySkip = {};
const grNoName = new Set(); // 한국어·영어 이름이 아직 없는 라쿠텐 해외 골프장(로그로 알려 줘요)
for (const f of files) {
  const rows = JSON.parse(await readFile(path.join(inDir, f), 'utf8'));
  if (!Array.isArray(rows) || /doubleeagle-courses/.test(f)) continue;
  // 바이골프는 같은 골프장·같은 시간대·같은 서비스(캐디·카트·홀·최소 인원)·같은 결제 방식으로 정가 상품과 바이골프 특가 상품을
  // 함께 올려요(로터스밸리 12/14: 정가 2,199바트, 특가 990바트. 공개 상품 조회상 조건 문구는 같고 특가는 원래 가격 2,199, 포인트·당일 예약 불가).
  // 가장 싼 것 하나만 두고, 같은 조건의 더 비싼 가격은 정가(list)로 붙여 할인으로 보여 줍니다.
  const bgCc = fixBgCountry(rows);
  if (bgCc.length) console.log(`바이골프 위안화 가격 때문에 중국으로 잡힌 해외 골프장 ${bgCc.length}곳을 제 나라로 고쳤어요: ${bgCc.slice(0, 15).join(', ')}`);
  const bgBest = new Map(), bgMax = new Map();
  for (const r of rows) {
    if (r.source !== 'baigolf') continue;
    if (localOnlyService(r.services)) { localOnlySkip['바이골프'] = (localOnlySkip['바이골프'] || 0) + 1; continue; }
    const k = [r.courseId, r.window || r.teeTime, !!r.caddie, !!r.cart, r.holes, r.minPlayers, !!r.payOnSite, !!r.deposit, r.currency].join('|'); // 통화가 다르면 숫자로 견줄 수 없어 따로 둡니다
    if (!bgBest.has(k) || r.price < bgBest.get(k).price) bgBest.set(k, r);
    if (!bgMax.has(k) || r.price > bgMax.get(k)) bgMax.set(k, r.price);
  }
  // 2026-12-10: 더 싼 쪽은 대개 카드(차터드) 회원 전용 특가였어요(일반 사용자는 결제 단계에서 막힘). 이제 수집기가 회원 전용 특가를 받지 않으므로
  // 남은 상품끼리 비싼 가격을 '정가'로 붙이지 않습니다(사이트 정가·할인가는 쓰지 않는 원칙).
  const bgKeep = new Set(bgBest.values());
  for (const r of rows) {
    curRow = r;
    if (r.source === 'baigolf' && !bgKeep.has(r)) continue;
    if (date && r.playDate && r.playDate !== date) continue;
    if (!(Number(r.priceKrw ?? r.priceJpy ?? r.price) > 0)) continue;
    // 티스캐너는 제휴 전까지 사이트에 싣지 않습니다(약관상 자동 수집 금지). 예전 원본 파일이 섞여도 건너뜁니다.
    if (r.source === 'teescanner') continue;
    if (DROPPED.has(r.source)) continue; // 가격 이점이 없어 뺀 예약처(2027-01-02)
    if (r.source === 'golfrock') continue; // 로그인 수집이라 내렸어요(2026-12-04).
    // 일본 현지 주민·회원만 쓸 수 있는 플랜(県民·市民 한정, 国内在住者 전용 등)은 한국 손님이 못 써서 뺍니다(라쿠텐 GORA, 2026-12-10).
    if (r.source === 'rakuten-gora' && localOnlyPlan(r.planName)) { localOnlySkip['라쿠텐 GORA'] = (localOnlySkip['라쿠텐 GORA'] || 0) + 1; continue; }
    // 바이골프 '태국인 전용' 같은 현지인 전용 상품은 뺍니다(2026-12-10). 회원 전용 특가(차터드 카드)는 수집기에서 이미 뺍니다.
    if (r.source === 'baigolf' && localOnlyService(r.services)) continue;
    if (r.source === 'teescanner') {
      add(`kr-ts-${r.courseId}`, { country: 'KR', name: r.courseName, area: r.area, rating: r.rating, lat: r.lat, lng: r.lng }, {
        site: '티스캐너', time: r.teeTime, price: r.priceKrw, list: r.listPriceKrw, cur: 'KRW', layout: r.courseLayout, caddie: r.caddie, url: r.reserveUrl,
        ...(Array.isArray(r.players) && r.players.length ? { pk: r.players } : {}),
      });
    } else if (r.source === 'official') {
      add(`kr-of-${r.courseId}`, { country: 'KR', name: r.courseName, area: r.area }, {
        site: '공식 홈페이지', time: r.teeTime, price: r.priceKrw, list: r.listPriceKrw, cur: 'KRW', layout: r.courseLayout, url: r.reserveUrl,
        ...(r.caddie ? { caddie: r.caddie } : {}), ...(r.players && r.players < 4 ? { pk: [2, 3, 4].filter((n) => n >= r.players) } : {}),
      });
    } else if (r.source === 'kakaogolf') {
      add(`kr-kk-${r.courseId}`, { country: 'KR', name: r.courseName, area: toTsArea(r.region), rating: r.rating, lat: r.lat, lng: r.lng }, {
        site: '카카오골프예약', time: r.teeTime, price: r.priceKrw, list: r.listPriceKrw, cur: 'KRW', layout: r.courseLayout, url: r.reserveUrl,
        ...(r.condition && !/^그린피$/.test(r.condition.trim()) ? { note: r.condition.trim().slice(0, 40) } : {}),
      });
    } else if (r.source === 'teeup') {
      // 티업엔조이: 카카오골프예약에 티타임을 공급하는 곳이라 가격이 같습니다. "라싸_특가" 같은 상품은 같은 골프장으로 묶습니다.
      add(`kr-tu-${r.courseName}`, { country: 'KR', name: r.courseName, area: toTsArea(r.region), lat: r.lat, lng: r.lng, ...(r.imageUrl ? { image: r.imageUrl } : {}) }, {
        site: '티업', time: r.teeTime, price: r.priceKrw, cur: 'KRW', layout: [r.courseLayout, r.holes && r.holes !== 18 ? `${r.holes}홀` : ''].filter(Boolean).join(' '), url: r.reserveUrl,
        ...(r.deal ? { note: r.deal } : {}),
      });
    } else if (r.source === 'golfrock' || r.source === 'greenlight' || r.source === 'golfland') {
      // 골프락(회원 목록)·그린라이트·골프랜드: 부킹/양도/조인. 지역 체계가 달라 이름으로만 묶습니다(loose).
      const brand = { golfrock: '골프락', greenlight: '그린라이트', golfland: '골프랜드' }[r.source];
      const kind = r.kind === 'join' ? (r.joinType === '양도' ? 'transfer' : 'join') : r.kind;
      const site = kind === 'join' ? `${brand} 조인` : kind === 'transfer' ? `${brand} 양도` : brand;
      const note = [kind === 'transfer' ? '양도' : kind === 'join' ? '조인' : null, r.courseLayout || null, r.seats ? `${r.seats}명 모집` : null, r.players ? `${r.players}인` : null, r.payment || null, r.note || null].filter(Boolean).join(' · ');
      add(`kr-${{ golfrock: 'gr', greenlight: 'gl', golfland: 'gd' }[r.source]}${kind[0]}-${r.courseName}`, { country: 'KR', name: r.courseName, area: r.region ?? '', loose: true }, {
        site, time: r.teeTime, price: r.priceKrw, cur: 'KRW', url: r.reserveUrl, ...(note ? { note } : {}), ...(kind === 'join' ? { join: true } : {}),
      });
    } else if (r.source === 'itsgolf') {
      // 이츠골프: 할인부킹(대부분 양도)과 조인. 지역 체계가 달라 이름으로만 묶습니다(loose).
      const join = r.kind === 'join';
      const note = [r.joinType && r.joinType !== '부킹' ? r.joinType : null, r.note || null, r.phoneOnly ? '전화 예약' : null].filter(Boolean).join(' · ');
      add(`kr-ig${join ? 'j' : ''}-${r.courseName}`, { country: 'KR', name: r.courseName, area: r.region ?? '', loose: true }, {
        site: join ? '이츠골프 조인' : '이츠골프', time: r.teeTime, price: r.priceKrw, cur: 'KRW', url: r.reserveUrl, ...(note ? { note } : {}), ...(join ? { join: true } : {}),
      });
    } else if (r.source === 'golfpang' && r.kind === 'booking') {
      // 골팡 부킹(양도 포함): 지역 체계가 달라 이름으로만 묶습니다(embed-data 의 loose 병합).
      const note = [r.joinType && r.joinType !== '부킹' ? r.joinType : null, r.caddie && r.caddie !== '일반캐디' ? r.caddie : null].filter(Boolean).join(' · ');
      add(`kr-gb-${r.courseName}`, { country: 'KR', name: r.courseName, area: r.region ?? '', loose: true }, {
        site: '골팡', time: r.teeTime, price: r.priceKrw, cur: 'KRW', url: r.reserveUrl, ...(note ? { note } : {}),
      });
    } else if (r.source === 'golfpang' || r.source === 'golfmon') {
      // 조인: 지역 체계가 달라 골프장 이름으로만 다른 출처와 묶습니다(embed-data 의 loose 병합).
      const fam = r.source === 'golfpang' ? 'gp' : 'gm';
      const label = r.source === 'golfpang' ? '골팡 조인' : '골프몬 조인';
      const note = ['조인', r.joinType, r.seats ? `${r.seats}명 모집` : null, r.caddie].filter(Boolean).join(' · ');
      add(`kr-${fam}-${r.courseName}`, { country: 'KR', name: r.courseName, area: r.region ?? '', loose: true }, {
        site: label, time: r.teeTime, price: r.priceKrw, cur: 'KRW', url: r.reserveUrl, note, join: true,
      });
    } else if (r.source === 'doubleeagle' && r.startAt) {
      // 더블이글 골프장 페이지의 최근 취소티 샘플 (대부분 공식 홈페이지 가격)
      const t = new Date(r.startAt).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });
      add(`kr-de-${r.courseId}`, { country: 'KR', name: r.courseName, area: toTsArea(dir.get(r.courseId)?.region) }, {
        site: r.via === '공홈' ? '공식 홈페이지(더블이글 확인)' : `${r.via ?? '기타'}(더블이글 확인)`, time: t, price: r.priceKrw, cur: 'KRW', layout: r.courseLayout, url: dir.get(r.courseId)?.website ?? dir.get(r.courseId)?.pageUrl,
      });
    } else if (r.source === 'baigolf') {
      // 바이골프(태국·베트남): 시간대별 1인 가격(현지 통화). 시간대는 그 안에서 배정되는 범위라 메모로 남깁니다.
      // 바이골프는 중국·한국·일본·호주·유럽 등 모든 나라를 받습니다. 나라를 못 정한 골프장만 뺍니다(수집 로그에 남아요).
      if (!r.country) continue;
      if (r.country === 'KR' && r.currency !== 'KRW') { bgSkip.push(r.courseName); continue; } // 국내 화면은 원화 기준이라, 원화가 아닌 국내 가격은 확인 후 넣습니다.
      const area = r.country === 'VN' ? vnArea(`${r.address} ${r.courseNameEn || ''}`) : r.country === 'TH' ? seaArea({ location: r.address, courseName: r.courseNameEn })
        : r.country === 'KR' ? toTsArea(r.region || '') : r.country === 'JP' ? (r.region || '') : `${CNAME[r.country] || r.country} > ${r.region || '기타 지역'}`;
      // 현장 결제 상품은 바이골프가 결제 단계에서 1인 서비스 수수료를 따로 받아요(2026-12-21 사용자 확인). 아는 금액은 더하고, 모르면 fx 로 최저가 비교에서 뺍니다.
      const bf = baigolfFee(r);
      const fee = bf && !bf.unknown ? bf.fee : 0;
      const ov = !['KR', 'JP'].includes(r.country); // 해외는 tot(캐디·카트 포함 1인)로, 국내·일본은 price(1인 총액)로 비교해요
      const bgFix = r.country === 'JP' ? BG_JP_NAMES[r.courseId] : null; // 깨진 바이골프 일본 이름 바로잡기(collectors/geo/jp-bg-names.json)
      add(r.country === 'KR' ? `kr-bg-${r.courseName}` : r.country === 'JP' ? `jp-bg-${r.courseId}` : `sea-bg-${r.courseId}`, { country: r.country, ...(r.country === 'KR' ? { loose: true } : {}), name: bgFix ? bgFix[0] : r.courseName, ...(bgFix ? { nameEn: bgFix[1] } : r.courseNameEn ? { nameEn: r.courseNameEn } : {}), area, ...(r.imageUrl ? { image: r.imageUrl } : {}), ...(BG_RATE[r.courseId] ? { rating: BG_RATE[r.courseId].r, ratingCount: BG_RATE[r.courseId].n } : {}) }, {
        site: '바이골프', time: r.teeTime, price: ov ? r.price : r.price + fee, cur: r.currency, url: r.reserveUrl,
        ...(fee ? { sf: fee } : {}), ...(bf?.unknown ? { fu: 1 } : {}),
        ...(r.listPrice ? { list: r.listPrice } : {}),
        // 바이골프 가격표의 서비스 아이콘(캐디·카트)은 그 가격에 포함된 항목이에요. 둘 다 있으면 이 가격이 캐디·카트 포함 1인 금액입니다.
        ...(r.caddie && r.cart ? { tot: r.price, xc: 0, ci: 1, ki: 1 } : r.caddie ? { ci: 1 } : r.cart ? { ki: 1 } : {}),
        ...(r.minPlayers ? { pmin: r.minPlayers } : {}),
        // 9홀 상품(예: 티아라 말라카 9H MYR 106)은 18홀과 비교하면 안 돼요. layout 에 '9홀'을 적어 화면이 따로 묶게 합니다.
        ...(r.holes && r.holes !== 18 ? { layout: `${r.holes}홀` } : {}),
        // 아이콘이 하나도 없는 행만 표시해 둡니다(아래 포함 항목 보정은 이 행에만). '18홀' 아이콘만 있는 그린피 전용 행은 보정하지 않아요.
        ...(Array.isArray(r.services) && r.services.length === 0 ? { _ni: 1 } : {}),
        // 아이콘이 있는 행은 포함 항목이 확정이에요(없는 아이콘 = 그 가격에 포함 안 됨). 아래 '바이골프 아이콘 기준' 보정에 씁니다.
        ...(Array.isArray(r.services) && r.services.length ? { _sv: 1 } : {}),
        // 바이골프 특가는 같은 포함 항목의 정가 상품과 나란히 나오는 하루 한정 수량 상품이고, 예약은 결제 후 골프장 확인을 거쳐 확정돼요(바이골프 이용 안내).
        note: [r.window ? `${r.window} 중 배정` : '', r.payOnSite ? '현장 결제' : '사전 결제', r.deposit ? '보증금' : '', r.listPrice ? '바이골프 특가(한정 수량)' : '', ov ? '' : feeNote(bf)].filter(Boolean).join(' · '),
      });
    } else if (r.source === 'rakuten-gora-overseas') {
      if (!r.country) continue; // 나라를 못 읽은 골프장(수집 로그에 이름이 남아요)
      // 라쿠텐 GORA 해외 예약(태국·베트남): 날짜별 플랜(엔화, 1인). 시각은 예약 화면에서 고르므로 비워 둡니다.
      const en = GR_EN[r.courseId], ko = GR_KO[r.courseId];
      if (!en && !ko && !['TH', 'VN'].includes(r.country)) grNoName.add(`${r.courseId} ${r.courseName}`);
      const area = r.area || (r.country === 'VN' ? vnArea(r.address || '') : r.country === 'TH' ? seaArea({ location: r.address, courseName: en || '' }) : `${CNAME[r.country] || r.country} > ${r.areaJa ? grArea(r.areaJa, r.country) : '기타 지역'}`);
      add(`sea-gr-${r.courseId}`, { country: r.country, name: ko || en || r.courseName, ...(en ? { nameEn: en } : {}), ...(ko ? {} : { nameJa: r.courseName }), area, ...(r.lat ? { lat: r.lat, lng: r.lng } : {}), ...(r.imageUrl ? { image: r.imageUrl } : {}), ...(r.rating ? { rating: r.rating } : {}) }, {
        site: '라쿠텐 GORA 해외', time: null, price: r.priceJpy, cur: 'JPY', url: r.reserveUrl,
        // 라쿠텐 플랜의 cart·caddie 코드는 그 플랜 요금에 포함된 항목이에요. 코드가 오면 플랜 요금을 1인 포함가로 씁니다.
        ...(r.cart != null ? { tot: r.priceJpy, xc: 0, ...(r.cart > 0 ? { ki: 1 } : {}), ...(r.caddie === 1 ? { ci: 1 } : {}) } : {}),
        ...(r.players?.[0] ? { pmin: r.players[0] } : {}), ...(r.players?.[1] ? { pmax: r.players[1] } : {}),
        note: [r.planJa ? translatePlan(r.planJa) : r.planName, r.stockStatus === 5 ? '리퀘스트 예약' : ''].filter(Boolean).join(' · '), ...(r.planJa && r.planJa !== r.planName ? { planJa: r.planJa } : {}),
      });
    } else if (r.source === 'golft') {
      // 골프T(태국, 한국어): 날짜별 1시간 단위 시간대 요청형 그린피(바트). 캐디피·카트비는 따로 붙어요.
      const city = { 푸켓: '푸켓·사무이', 사무이: '푸켓·사무이', 끄라비: '푸켓·사무이', 칸차나부리: '깐짜나부리', 깐짜나부리: '깐짜나부리', 치앙라이: '치앙마이', 후아힌: '후아힌', 카오야이: '카오야이', 방콕: '방콕', 파타야: '파타야', 치앙마이: '치앙마이' }[r.city];
      if (!r.cur || !r.country) continue; // 태국 밖 골프장은 통화를 확인한 뒤에 넣습니다.
      const area = r.country !== 'TH' ? `${CNAME[r.country] || r.country} > ${r.city || '기타 지역'}` : city ? `태국 > ${city}` : seaArea({ location: r.address || '', courseName: r.courseNameEn || '' });
      const tot = r.price + (r.caddyFee || 0) + (r.cartFee || 0);
      add(`sea-gt-${r.courseId}`, { country: r.country, name: r.courseName, ...(r.courseNameEn ? { nameEn: r.courseNameEn } : {}), area, ...(r.imageUrl ? { image: r.imageUrl } : {}) }, {
        site: '골프T', time: r.teeFrom, ...(r.courseHoles === 9 ? { lh: 9 } : {}), price: r.price, cur: r.cur, url: r.reserveUrl, tot, xc: r.caddyFee || 0, ...(r.cartFee ? { xk: r.cartFee } : {}),
        ...(r.minPlayers ? { pmin: r.minPlayers } : {}),
        note: [`${r.teeFrom}~${r.teeTo} 중 배정 · 요청 예약`, r.caddyFee ? `캐디피 ฿${r.caddyFee}` : null, r.cartFee ? `카트비 ฿${r.cartFee}` : null].filter(Boolean).join(' · '),
      });
    } else if (r.source === 'gogolf') {
      // 고골프(web.gogolf.co.id, 인도네시아): 날짜별 오전·오후 1인 외국인(Standard) 요금. 카트 포함, 캐디는 골프장마다 달라요.
      const g = gogolfCard(r, { CNAME, seaArea });
      r.location ||= g.loc;
      add(g.key, g.base, g.offer);
    } else if (r.source === 'baygolf') {
      // 베이골프(baygolf.vn, 베트남): 이달 요금표의 외국인 1인 요금. 캐디·카트 포함.
      const b = baygolfCard(r, { CNAME, seaArea, gkArea });
      r.address ||= b.loc;
      add(b.key, b.base, b.offer);
    } else if (r.source === 'flightgolf') {
      // 플라이트골프(flightgolf.com.vn, 베트남): 이달 요금표의 외국인 1인 요금. 캐디·카트 포함.
      // 요금표의 지역은 '빈푹·하이즈엉'처럼 가까운 곳을 묶은 이름이라 큰 지역(area)에만 쓰고 시·군 표시에는 쓰지 않아요.
      const f = flightgolfCard(r, { gkArea });
      add(f.key, f.base, f.offer);
    } else if (r.source === 'teetimesvn') {
      // 티타임스 베트남(teetimes.vn): 외국인용 예약 사이트의 기간·요일별 1인 요금. 카드 수수료 2%를 더합니다.
      const t = teetimesvnCard(r, { gkArea }, (p) => rateFee({ tot: p }, p, TV_FEE_RATE));
      r.address ||= t.loc;
      add(t.key, t.base, t.offer);
    } else if (r.source === 'bookgolfvn') {
      // 북골프 베트남(bookgolf.vn): 해외 손님용 예약 창의 날짜별 1인 요금(캐디·카트 포함). 카드 수수료 3%를 더합니다.
      const b = bookgolfvnCard(r, { gkArea }, (p) => rateFee({ tot: p }, p, BG_FEE_RATE));
      r.address ||= b.loc;
      add(b.key, b.base, b.offer);
    } else if (r.source === 'gbvietnam') {
      // 골프부킹비엣남(golf-booking.vn, 베트남): 평일·주말로 나뉜 외국인 1인 요금. 캐디·카트 포함.
      const g = gbvietnamCard(r, { gkArea });
      add(g.key, g.base, g.offer);
    } else if (AGENCY[r.source]) {
      // 마이투어·블루투어·트래블라오·스윙치앙마이·타이골프·블루망고·투어파이브·말레이시아 골프부킹·골프푸켓·푸켓골프넷·푸켓골프레저·캄보디아 골프딜: 여행사의 공개 요금표.
      const a = agencyCard(r, { CNAME, seaArea });
      if (a.loc) r.location ||= a.loc;
      add(a.key, a.base, a.offer);
    } else if (r.source === 'golfbooking-vn') {
      // 골프부킹(golfbooking.com.vn, 베트남): 날짜별 티타임 1인 외국인 요금(동). 포함 항목에 캐디·카트가 있으면 그 금액이 캐디·카트 포함 1인 금액이에요.
      const both = r.caddie && r.cart;
      add(`sea-gk-${r.courseId}`, { country: 'VN', name: r.courseName, ...(r.courseNameEn ? { nameEn: r.courseNameEn } : {}), area: gkArea(r.addressAscii || '') }, {
        site: '골프부킹', time: r.teeTime, price: r.price, cur: 'VND', url: r.reserveUrl, ...(r.listPrice ? { list: r.listPrice } : {}),
        ...rateFee(both ? { tot: r.price, xc: 0, ci: 1, ki: 1, cart: 1 } : r.caddie ? { ci: 1 } : r.cart ? { ki: 1, cart: 1 } : {}, r.price, GK_FEE_RATE),
        note: [gkInc(r.includes), r.meal ? '식사 포함' : null, '외국인 요금'].filter(Boolean).join(' · '),
      });
    } else if (r.source === 'golface') {
      // 골페이스(대만)는 2026-12-24 사용자 결정으로 뺐어요: 대만 휴대폰 문자 인증으로만 가입되고 비회원 구매가 없어 한국 이용자가 예약하기 어려워요.
      // 예전에 받아 둔 원본이 남아 있어도 사이트에 올리지 않습니다.
      continue;
    } else if (r.source === 'golfsavers') {
      // 골프세이버스(캄보디아·라오스·미얀마·필리핀 등): 날짜별 1인 그린피(미국 달러). 상품 이름에 캐디·카트 포함 여부가 들어 있어요.
      const cc = GS_COUNTRY[r.country] || r.country;
      const ko = CNAME[cc] || cc;
      const reg = GS_REGION[(r.region || '').toLowerCase()] || r.region || '기타 지역';
      add(`sea-gs-${r.courseId}`, { country: cc, name: r.courseName, nameEn: r.courseName, area: `${ko} > ${reg}`, ...(r.lat ? { lat: r.lat, lng: r.lng } : {}), ...(r.rating ? { rating: r.rating, ...(r.ratingCount ? { ratingCount: r.ratingCount } : {}) } : {}) }, {
        // 골프세이버스는 정확한 티오프 대신 시간 범위(예: 11:30~14:45)를 줘요. 시간순 정렬에서 첫 시간에 맞춰 들어가도록 범위를 시간으로 씁니다.
        ...(Number(r.holes) === 9 ? { lh: 9 } : {}), // 코스가 9홀(scripts/nine-hole.mjs)
        site: '골프세이버스', time: r.teeFrom && r.teeTo ? `${r.teeFrom}~${r.teeTo}` : r.teeFrom || null, price: r.price, cur: r.cur || 'USD', url: r.reserveUrl,
        ...gsFee(gsTotal(r), r.price),
        note: [gsPlan(r.productName), r.teeFrom && r.teeTo ? '이 시간 범위 안에서 티오프' : null].filter(Boolean).join(' · '),
      });
    } else if (r.source === 'golfdigg') {
      // 골프장이 아닌 항목(골프딕 테스트 상점, 탑골프 연습장)은 뺍니다.
      if (GD_SKIP.has(r.slug)) continue;
      // 골프딕(태국·베트남): 1인 그린피(현지 통화). 카트비·캐디피는 현장 별도인 곳이 많아 메모로 남깁니다.
      const area = seaArea(r);
      const ko = GD_KO[r.slug];
      // 1인 최종 금액(골프딕 예약 화면 규칙): 그린피 + 캐디피(1인) + 필수 카트비(1인 1카트).
      // 카트가 필수가 아니면 걸어서 칠 수 있어요. 그때 카트비는 옵션(ko)으로 따로 둡니다. 무료 포함이면 ci/ki 로 표시합니다.
      const cad = r.freeCaddy ? 0 : r.caddyFee;
      const cp = Number(r.cartPrice ?? r.cartFee ?? 0) || 0;
      const kReq = !r.freeCart && r.cartRequired, kOpt = !r.freeCart && r.cartRequired === false && cp > 0 ? cp : 0;
      const tot = cad == null ? null : Math.round(r.price + cad + (kReq ? cp : 0));
      add(`sea-gd-${r.courseId}`, { country: area.startsWith('베트남') ? 'VN' : 'TH', name: ko || r.courseName, ...(ko ? { nameEn: r.courseName } : {}), area, lat: r.lat, lng: r.lng, ...(r.imageUrl ? { image: r.imageUrl } : {}), ...(r.rating ? { rating: r.rating, ...(r.ratingCount ? { ratingCount: r.ratingCount } : {}) } : {}) }, {
        ...(tot != null ? { tot, xc: cad || 0, ...(r.freeCaddy ? { ci: 1 } : {}), ...(r.freeCart ? { ki: 1 } : {}), ...(kReq ? (cp ? { xk: cp } : { kx: 1 }) : {}), ...(kOpt ? { ko: kOpt } : {}) } : {}),
        site: '골프딕', time: r.teeTime, ...(r.courseHoles === 9 ? { lh: 9 } : {}), price: r.price, cur: r.currency || 'THB', url: r.reserveUrl,
        ...(r.minPlayers ? { pmin: r.minPlayers } : {}), ...(r.maxPlayers ? { pmax: r.maxPlayers } : {}),
        ...(r.deal ? { note: '특가' } : {}), ...(r.freeCart ? { cart: 1 } : {}),
      });
    } else if (r.source === 'jalan') {
      jalan.push(r); // 아래에서 라쿠텐 GORA 같은 골프장에 붙입니다.
    } else if (r.source === 'accordia') {
      accordia.push(r); // 아래에서 라쿠텐 GORA 같은 골프장에 붙입니다.
    } else if (r.source === 'rakuten-gora') {
      if (/シ\|?ス\|?テ\|?ム\|?テ\|?ス\|?ト/.test(r.courseName || '')) continue; // 라쿠텐이 시험용으로 만든 가짜 골프장('システムテスト用GC_test')
      // 예약 링크는 플랜마다 plan_id 만 달라서, 골프장 단위 틀(urlTpl)과 플랜 번호(pid)로 나눠 저장합니다.
      const tpl = r.planUrl && r.planId ? r.planUrl.split(String(r.planId)).join('{p}') : null;
      add(`jp-gora-${r.courseId}`, {
        country: 'JP', ...localizeJP({ id: r.courseId, name: r.courseName, area: r.area, lat: r.lat, lng: r.lng }), rating: r.rating, ratingCount: r.ratingCount, ...(r.lat > 0 ? { lat: r.lat, lng: r.lng } : {}), image: r.imageUrl,
        ic: r.ic ?? null, icDist: IC_DIST(r.icDistance), rsv: r.rsvType ?? null, urlTpl: tpl,
        cancel: summarizeCancel(r.cancelFeeFlag, r.cancelFee), cancelJa: r.cancelFee ? r.cancelFee.normalize('NFKC').slice(0, 300) : null,
      }, Object.fromEntries(Object.entries({
        site: '楽天GORA', time: r.teeTime, price: r.priceJpy, cur: 'JPY', plan: translatePlan(r.planName), planJa: r.planName ? r.planName.normalize('NFKC') : null,
        caddie: r.caddie, lunch: r.lunch, url: tpl ? undefined : r.reserveUrl, pid: tpl ? r.planId : undefined,
        pt: r.planType, lt: r.limitedTime || undefined, pmin: r.players?.[0], pmax: r.players?.[1], cart: r.cart, a2: r.assu2sum || undefined, g2: r.assort2b || undefined, g3: r.assort3b || undefined,
        f2: r.addFee2b ?? undefined, f3: r.addFee3b ?? undefined, d4: r.discount4sum || undefined, drink: r.drink || undefined, stay: r.stay || undefined,
        ...(ageOf(r.planName) || {}), compe: r.compe || undefined, ss: r.stockStatus ?? undefined, sc: r.stockCount ?? undefined, round: r.round ?? undefined,
      }).filter(([, v]) => v !== undefined && v !== null)));
    }
  }
}

// 아코디아 골프 공식 예약(reserve.accordiagolf.com): 같은 골프장이 라쿠텐 GORA 에 있으면 그 골프장에 예약처로 붙이고,
// 없으면 아코디아 번호로 따로 만듭니다. 가격은 1인 총액(税込·利用税 포함)입니다.
{
  const goraOf = jpGoraMatcher(courses);
  let hit = 0;
  const seen = new Set();
  for (const r of accordia) {
    if (localOnlyPlan(r.planName)) { localOnlySkip['아코디아 골프'] = (localOnlySkip['아코디아 골프'] || 0) + 1; continue; }
    const gid = goraOf(r.courseName, r.pref);
    const id = gid || `jp-ac-${r.courseId}`;
    if (!seen.has(r.courseId)) { seen.add(r.courseId); if (gid) hit++; }
    add(id, {
      country: 'JP', ...localizeJP({ id: null, name: r.courseName, area: r.pref }), image: r.imageUrl || undefined,
      urls: { '아코디아 골프': r.siteUrl },
    }, Object.fromEntries(Object.entries({
      site: '아코디아 골프', time: r.times?.length ? r.times.join(',') : r.teeTime, price: r.priceJpy, cur: 'JPY', plan: translatePlan(r.planName), planJa: r.planName ? r.planName.normalize('NFKC') : null,
      caddie: r.caddie ? 'caddie' : undefined, lunch: r.lunch || undefined, a2: r.twoSum || undefined, sc: r.avail ?? undefined, rt: 1, url: r.reserveUrl, ...groupFee(r),
      ...(ageOf(r.planName) || {}), compe: /コンペ/.test(r.planName || '') || undefined,
    }).filter(([, v]) => v !== undefined && v !== null)));
  }
  if (accordia.length) console.log(`아코디아 골프 ${seen.size}곳 (라쿠텐 GORA 골프장에 붙임 ${hit}곳)`);
}
// じゃらんゴルフ(자란골프): 플랜 금액은 1인 총액(税込·利用税 포함)이에요. 같은 골프장이 라쿠텐 GORA 에 있으면 그 골프장에 붙이고,
// 없으면 자란 번호로 따로 만듭니다. 현지 주민·회원 등만 쓸 수 있는 한정 플랜은 뺍니다.
{
  const goraOf = jpGoraMatcher(courses);
  let hit = 0;
  const seen = new Set();
  for (const r of jalan) {
    if (localOnlyPlan(r.planName)) { localOnlySkip['자란골프'] = (localOnlySkip['자란골프'] || 0) + 1; continue; }
    const gid = goraOf(r.courseName, r.pref);
    const id = gid || `jp-jl-${r.courseId}`;
    if (!seen.has(r.courseId)) { seen.add(r.courseId); if (gid) hit++; }
    add(id, {
      country: 'JP', ...localizeJP({ id: null, name: r.courseName, area: r.pref }), image: r.imageUrl ? r.imageUrl.replace(/\?w=\d+&h=\d+$/, '') : undefined,
      ...(r.rating ? { rating: r.rating } : {}), urls: { '자란골프': `https://golf-jalan.net/${r.courseId}/` },
    }, Object.fromEntries(Object.entries({
      site: '자란골프', time: null, price: r.price, cur: 'JPY', plan: translatePlan(r.planName), planJa: r.planName ? r.planName.normalize('NFKC') : null,
      caddie: r.caddie ? 'caddie' : undefined, lunch: r.lunch || undefined, a2: r.twoSum || undefined, url: r.reserveUrl, ...groupFee(r),
      ...(ageOf(r.planName) || {}), compe: /コンペ/.test(r.planName || '') || undefined,
    }).filter(([, v]) => v !== undefined && v !== null)));
  }
  if (jalan.length) console.log(`자란골프 ${seen.size}곳 (라쿠텐 GORA 골프장에 붙임 ${hit}곳)`);
}
// 엔→원 환율(ExchangeRate-API 무료 공개 주소). 실패하면 참고 환율을 씁니다.
let fx = { jpyKrw: 9.3, thbKrw: 42, vndKrw: 0.055, usdKrw: 1400, source: '참고 환율', date: null };
try {
  // --fx 파일: 날짜를 여러 개 만들 때 환율을 한 번만 받아 같이 씁니다(먼 날짜까지 백 번 가까이 부르지 않게).
  const cached = args.fx ? await readFile(args.fx, 'utf8').catch(() => null) : null;
  const j = cached ? JSON.parse(cached) : await (await fetch('https://open.er-api.com/v6/latest/JPY', { signal: AbortSignal.timeout(8000) })).json();
  if (args.fx && !cached && j?.rates?.KRW) await writeFile(args.fx, JSON.stringify(j));
  if (j?.rates?.KRW) fx = { jpyKrw: j.rates.KRW, thbKrw: j.rates.THB ? j.rates.KRW / j.rates.THB : 42, vndKrw: j.rates.VND ? j.rates.KRW / j.rates.VND : 0.055, usdKrw: j.rates.USD ? j.rates.KRW / j.rates.USD : undefined, cnyKrw: j.rates.CNY ? j.rates.KRW / j.rates.CNY : undefined, source: 'ExchangeRate-API', date: (j.time_last_update_utc || '').slice(5, 16) };
  // 모든 통화의 원화 환율(1단위 = 몇 원). 바이골프 중국·유럽처럼 새 통화가 들어와도 원화로 바꿀 수 있게 통째로 둡니다.
  if (j?.rates?.KRW) fx.krw = Object.fromEntries(Object.entries(j.rates).filter(([, v]) => v > 0).map(([k, v]) => [k, +(j.rates.KRW / v).toPrecision(6)]));
} catch { /* 참고 환율 사용 */ }
// 환율을 못 받았을 때 참고 환율(대략값). 화면에는 환율 출처가 '참고 환율'로 표시됩니다.
fx.krw ||= { KRW: 1, JPY: fx.jpyKrw, THB: fx.thbKrw, VND: fx.vndKrw, USD: fx.usdKrw, CNY: 195, TWD: 44, HKD: 180, MOP: 175, SGD: 1050, MYR: 320, PHP: 24, IDR: 0.09, AUD: 920, NZD: 830, EUR: 1500, GBP: 1780, CZK: 60, HUF: 3.8 };
// 나라별 현지 통화: 라쿠텐 GORA 해외(엔화 결제)를 그 나라 통화로 환산해 다른 예약처와 비교할 때 씁니다.
const LOCAL = { TH: 'THB', VN: 'VND', CN: 'CNY', TW: 'TWD', HK: 'HKD', MO: 'MOP', SG: 'SGD', MY: 'MYR', PH: 'PHP', ID: 'IDR', KH: 'USD', LA: 'USD', MM: 'USD', AU: 'AUD', NZ: 'NZD', KR: 'KRW' };
// 라쿠텐 GORA 해외는 엔화로 결제하지만, 같은 골프장의 다른 예약처(바트·동)와 최저가를 비교하려고 현지 통화로 환산해 둡니다.
// 원래 엔화 금액은 jpy 와 메모에 남깁니다.
for (const [id, c] of courses) if (id.startsWith('sea-gr-')) {
  const to = LOCAL[c.country], rate = to && fx.krw[to];
  if (!rate) continue; // 현지 통화를 모르면 엔화 그대로 둡니다.
  for (const o of c.offers) if (o.cur === 'JPY' && o.price) {
    o.jpy = o.price;
    o.price = Math.round((o.price * fx.jpyKrw) / rate);
    if (o.tot != null) o.tot = o.price; // 플랜 요금 그대로가 포함가
    o.cur = to;
    o.note = [`엔화 결제 ¥${o.jpy.toLocaleString('en-US')} (환산가)`, o.note].filter(Boolean).join(' · ');
  }
}
if (Object.keys(localOnlySkip).length) console.log(`현지 주민·현지인 전용 요금 뺌: ${Object.entries(localOnlySkip).map(([k, v]) => `${k} ${v}건`).join(', ')}`);
if (bgSkip.length) console.log(`바이골프 국내 가격 중 원화가 아닌 ${bgSkip.length}건은 넣지 않았어요: ${[...new Set(bgSkip)].slice(0, 10).join(', ')}`);
// 파3(쇼트 코스)만 있는 골프장: 이름에 파3·쇼트 코스·파54 같은 표시가 있는 곳. 화면에서는 기본 목록에서 빼고 옵션으로만 보여 줍니다.
const P3 = /파\s?3(?!\d)|파쓰리|\bpar\s?-?3(?!\d)|par\s?three|パー\s?3(?!\d)|パースリー|ショートコース|쇼트\s?코스|숏\s?코스|short\s?course|executive\s?course|\bpar\s?(2[7-9]|30|5[4-9]|60)\b|파\s?(2[7-9]|30|5[4-9]|60)(?!\d)/i;
if (grNoName.size) console.log(`라쿠텐 해외 골프장 중 한국어·영어 이름이 없는 ${grNoName.size}곳(overseas-names*.json 에 추가 필요): ${[...grNoName].slice(0, 20).join(', ')}`);
// 홍콩·마카오는 따로 나라로 두지 않고 중국의 지역으로 넣어요(사용자 요청 2026-12-07). 가격 통화(HKD·MOP)는 그대로 둡니다.
const TO_CN = { HK: '홍콩', MO: '마카오' };
for (const c of courses.values()) if (TO_CN[c.country]) {
  const sub = String(c.area || '').split(' > ').slice(1).filter((x) => x && x !== TO_CN[c.country]);
  c.area = ['중국', TO_CN[c.country], ...sub].join(' > ');
  c.country = 'CN';
}
// 중국 지명은 한자음(상해) 대신 현지 발음 한국어 표기 + (한자음) + 영문으로 보여 줘요. 예: 상하이(상해) Shanghai (사용자 요청 2026-12-07)
const CN_PLACE = [['북경', '베이징', 'Beijing'], ['상해', '상하이', 'Shanghai'], ['천진', '톈진', 'Tianjin'], ['중경', '충칭', 'Chongqing'], ['광동', '광둥', 'Guangdong'], ['광서', '광시', 'Guangxi'],
  ['강소', '장쑤', 'Jiangsu'], ['강서', '장시', 'Jiangxi'], ['절강', '저장', 'Zhejiang'], ['복건', '푸젠', 'Fujian'], ['안휘', '안후이', 'Anhui'], ['산동', '산둥', 'Shandong'], ['산서', '산시', 'Shanxi'],
  ['섬서', '산시', 'Shaanxi'], ['하남', '허난', 'Henan'], ['하북', '허베이', 'Hebei'], ['호남', '후난', 'Hunan'], ['호북', '후베이', 'Hubei'], ['해남', '하이난', 'Hainan'], ['사천', '쓰촨', 'Sichuan'],
  ['귀주', '구이저우', 'Guizhou'], ['운남', '윈난', 'Yunnan'], ['요녕', '랴오닝', 'Liaoning'], ['길림', '지린', 'Jilin'], ['흑룡강', '헤이룽장', 'Heilongjiang'], ['내몽고', '네이멍구', 'Inner Mongolia'],
  ['청해', '칭하이', 'Qinghai'], ['감숙', '간쑤', 'Gansu'], ['영하', '닝샤', 'Ningxia'], ['신강', '신장', 'Xinjiang'], ['서장', '시짱', 'Tibet'], ['심천', '선전', 'Shenzhen'], ['광주', '광저우', 'Guangzhou'],
  ['소주', '쑤저우', 'Suzhou'], ['항주', '항저우', 'Hangzhou'], ['남경', '난징', 'Nanjing'], ['청도', '칭다오', 'Qingdao'], ['대련', '다롄', 'Dalian'], ['하문', '샤먼', 'Xiamen'], ['곤명', '쿤밍', 'Kunming'],
  ['해구', '하이커우', 'Haikou'], ['삼아', '싼야', 'Sanya'], ['위해', '웨이하이', 'Weihai'], ['연태', '옌타이', 'Yantai'], ['동관', '둥관', 'Dongguan'], ['주해', '주하이', 'Zhuhai'], ['계림', '구이린', 'Guilin']];
const CN_LABEL = new Map();
for (const [hj, ko, en] of CN_PLACE) { const l = `${ko}(${hj}) ${en}`; CN_LABEL.set(hj, l); CN_LABEL.set(ko, l); CN_LABEL.set(en.toLowerCase(), l); }
CN_LABEL.set('홍콩', '홍콩 Hong Kong'); CN_LABEL.set('hong kong', '홍콩 Hong Kong'); CN_LABEL.set('마카오', '마카오 Macau'); CN_LABEL.set('macau', '마카오 Macau');
for (const c of courses.values()) if (c.country === 'CN' && c.area) {
  c.area = c.area.split(' > ').map((x, i) => (i ? CN_LABEL.get(x.trim()) || CN_LABEL.get(x.trim().toLowerCase()) || x : x)).join(' > ');
}
// 해외 골프장 이름: 정식 영어 이름 기준 한국어 음차로 통일하고, 영어 표기가 다른 같은 골프장을 같은 이름으로 맞춥니다(묶기는 embed-data).
{
  const miss = localizeOverseas(courses);
  // 코스별 카드는 골프장 카드로 묶이니, 어느 코스 가격인지 티타임마다 적어 둬요(화면 가격 옆 작은 글씨).
  for (const c of courses.values()) if (c.crs) { for (const o of c.offers) o.sub ||= c.crs; delete c.crs; }
  if (miss.length) console.log(`해외 골프장 중 이름표(collectors/geo/overseas-names.json)에 없는 ${miss.length}곳: ${miss.slice(0, 30).join(', ')}`);
}
// 지역 이름 정리: 앞뒤 공백을 지우고, 같은 곳의 다른 표기(싱가폴 → 싱가포르 등)를 하나로 맞춥니다.
// 싱가포르처럼 도시 하나뿐인 나라는 '싱가포르 > 싱가포르' 한 지역으로 둡니다(화면에서 자동으로 골라져요).
const AREA_ALIAS = { '싱가폴': '싱가포르', 'Singapore': '싱가포르', '퀸즐랜드 주': '퀸즐랜드주', '씨엠립': '시엠립', '멜라카': '말라카', 'DKI 자카르타 특별주': '자카르타', '발리주': '발리' };
const CITY_STATE = { SG: '싱가포르' };
for (const c of courses.values()) if (c.area) {
  const a = c.area.split('>').map((x) => x.trim()).filter(Boolean).map((x, i) => (i ? AREA_ALIAS[x] || x : x));
  if (CITY_STATE[c.country]) { c.area = `${CITY_STATE[c.country]} > ${CITY_STATE[c.country]}`; continue; }
  c.area = a.join(' > ');
  // 일본은 어느 출처든 '효고현 (고베·오사카 근교)'처럼 대표 도시를 괄호로 붙입니다(바이골프 등 현 이름만 오는 출처 포함).
  if (c.country === 'JP') c.area = jpAreaWithCity(c.area);
}
// 해외 골프장 위치를 '지역 > 시·군' 한 단계 더 보여 줘요(사용자 요청 2026-12-10: 방콕 > 빠툼타니).
// 예약처 주소에서 시·군(도)을 찾아 c.sub 로 둡니다. 지역 필터·SEO 주소에 쓰는 area 는 그대로 두고,
// 주소로 보아 예약처 지역이 틀린 곳(호주 주·뉴질랜드 지역)만 area 마지막 칸을 고칩니다. 지명표: collectors/geo/overseas-places.json
{
  const none = {}, fixed = [];
  for (const [id, c] of courses) {
    const txt = c._txt ? [...c._txt] : []; delete c._txt;
    if (c.country === 'KR' || c.country === 'JP' || !c.area) continue;
    const r = overseasPlace(c.country, c.area, txt, [id]);
    if (r.region) {
      const reg = c.country === 'CN' ? CN_LABEL.get(r.region) || r.region : r.region;
      fixed.push(`${c.name}: ${c.area.split(' > ').pop()} → ${reg}`);
      c.area = [...c.area.split(' > ').slice(0, -1), reg].join(' > ');
    }
    if (r.sub) c.sub = r.sub;
    else none[c.country] = (none[c.country] || 0) + 1;
  }
  if (fixed.length) console.log(`주소와 다른 지역에 들어가 있어 바로잡은 해외 골프장 ${fixed.length}곳: ${fixed.join(', ')}`);
  if (Object.keys(none).length) console.log(`해외 골프장 중 시·군을 못 찾은 곳(지역과 같거나 주소 없음 포함): ${JSON.stringify(none)}`);
}
// 바이골프는 같은 골프장 같은 날짜의 티타임마다 같은 상품을 팔지만, 가격표의 캐디·카트 아이콘이 일부 행에만 붙어 나오는 일이 있어요.
// 한 행이라도 아이콘이 있으면 그 골프장의 '아이콘이 아예 없는' 바이골프 행에만 같은 포함 항목을 적용합니다.
// '18홀'·'9홀' 아이콘만 있는 행은 그린피 전용 상품이라 건드리지 않아요(2026-12-08 코타 퍼마이 'Sun PM' 18홀 전용 MYR 473,
// 티아라 말라카 9홀 MYR 106 이 캐디·카트 포함으로 잘못 표시됐던 문제). 9홀 행에는 옮기지 않아요.
for (const c of courses.values()) {
  const bg = c.offers.filter((o) => o.site === '바이골프');
  const ci = bg.some((o) => o.ci), ki = bg.some((o) => o.ki);
  for (const o of bg) {
    const ni = o._ni; delete o._ni;
    if (!ci && !ki) continue;
    if (o.tot != null || !ni || o.layout) continue;
    if (ci && ki) Object.assign(o, { tot: o.price, xc: 0, ci: 1, ki: 1 });
    else Object.assign(o, ci ? { ci: 1 } : { ki: 1 });
  }
}
// 해외 골프장 캐디·카트 요금(사용자 요청 2026-12-07): 예약처가 포함 여부를 알려 주지 않는 가격에, 우리가 골프장 공식 요금표 등에서
// 직접 확인한 캐디·카트 규칙을 붙여 1인 포함가(tot)를 만듭니다. 출처 URL·확인일은 collectors/fees/overseas-fees.json 에 남겨요.
//  cart:   'incl'(그린피에 포함) | 'req'(필수, fee 별도) | 'opt'(선택, fee) | 'none'(없음·걷기)
//  caddie: 'incl' | 'req'(필수, fee) | 'opt'(선택, fee 있으면) | 'none'(제도 없음)
{
  let fees = {};
  try { fees = JSON.parse(await readFile(new URL('../collectors/fees/overseas-fees.json', import.meta.url), 'utf8')).courses || {}; } catch { /* 파일이 없으면 건너뜀 */ }
  let n = 0;
  for (const [id, c] of courses) {
    const f = fees[id];
    if (!f) continue;
    for (const o of c.offers) {
      if (o.tot != null || !(o.price > 0)) continue;
      if (f.cur && f.cur !== o.cur) continue; // 요금표 통화와 가격 통화가 다르면 더하지 않아요.
      const cart = f.cart || {}, cad = f.caddie || {};
      // 확인 못 한 곳(unverified)이나 카트·캐디 중 하나라도 규칙을 모르는 곳은 포함가를 만들지 않아요(추측 금지).
      if (f.confidence === 'unverified' || !cart.mode || !cad.mode || (cart.mode === 'req' && !cart.fee)) continue;
      // 예약처가 이미 포함이라고 밝힌 항목(o.ci·o.ki)은 요금표 값을 덧붙이지 않아요.
      const xc = !o.ci && cad.mode === 'req' ? cad.fee || 0 : 0, xk = !o.ki && cart.mode === 'req' ? cart.fee || 0 : 0;
      // 캐디가 필수인데 금액을 공개한 곳이 없으면 cx(캐디피 별도)로 표시하고 포함가에는 더하지 않아요.
      Object.assign(o, { tot: o.price + xc + xk, xc, fs: 1 },
        o.ci ? {} : cad.mode === 'incl' ? { ci: 1 } : cad.mode === 'opt' ? { co: 1 } : cad.mode === 'req' && !cad.fee ? { cx: 1 } : {},
        o.ki ? {} : cart.mode === 'incl' ? { ki: 1 } : cart.mode === 'req' ? { xk } : cart.mode === 'opt' ? (cart.fee ? { ko: cart.fee } : { kop: 1 }) : {});
      n++;
    }
    if (f.src && c.offers.some((o) => o.fs)) c.feeSrc = f.src;
  }
  if (n) console.log(`캐디·카트 요금표 적용: 티타임 ${n}개`);
}
// 바이골프 아이콘 기준(사용자 요청 2026-12-08): 가격표에 서비스 아이콘이 있으면 그 행의 포함 항목은 확정이에요.
// 요금표로도 포함가를 못 만든 행에, 아이콘에 없는 캐디·카트를 '별도'로 적고 그 가격을 1인 금액으로 씁니다.
//  - 캐디 제도가 없는 나라(호주·뉴질랜드·싱가포르·미국 등): 캐디 없음 = 노캐디 셀프라운드, 카트가 없으면 걸어서(카트 선택) → 비교에 넣어요.
//  - 캐디가 있는 나라(태국·말레이시아·베트남 등): 빠진 캐디·카트는 cx·kx(별도)로 적어요. 가격 기준 통일(price-basis.mjs)이
//    조사한 요금을 더하거나, 모르면 최저가 비교에서 빼요(nb).
{
  const CADDIE_LAND = new Set(['TH', 'VN', 'MY', 'ID', 'KH', 'LA', 'PH', 'CN', 'TW', 'MM', 'LK', 'IN', 'KR', 'JP']);
  let n = 0;
  for (const c of courses.values()) for (const o of c.offers) {
    const sv = o._sv; delete o._sv;
    if (!sv || o.tot != null || o.site !== '바이골프' || !(o.price > 0)) continue;
    const cl = CADDIE_LAND.has(c.country);
    Object.assign(o, { tot: o.price, xc: 0 },
      o.ci ? {} : cl ? { cx: 1 } : {},
      o.ki ? {} : cl ? { kx: 1 } : { kop: 1 },
      {});
    n++;
  }
  if (n) console.log(`바이골프 아이콘 기준 포함 항목 확정: 티타임 ${n}개`);
}
// 결제 단계 수수료(sf, 1인): 해외는 캐디·카트 포함가(tot)를 다 만든 뒤 마지막에 더해요(국내·일본은 위에서 price 에 이미 더함).
{
  let n = 0, unk = 0;
  for (const c of courses.values()) for (const o of c.offers) {
    if (o.fu) unk++;
    if (!o.sf || ['KR', 'JP'].includes(c.country)) continue;
    // 그린피만 있는 상품(tot 없음)은 그린피 칸에 더해요. 수수료도 결제할 때 내는 돈이라서요.
    if (o.tot == null) o.price = Math.round((o.price + o.sf) * 100) / 100; else o.tot = Math.round((o.tot + o.sf) * 100) / 100;
    n++;
  }
  if (n || unk) console.log(`결제 수수료: 더함 ${n}개 · 금액 몰라 최저가 비교 제외 ${unk}개`);
}
// 한 골프장에 통화가 다른 예약처가 섞일 수 있어요(골프세이버스 달러 + 골프부킹 동). 정렬·검사는 원화로 바꾼 값으로 합니다.
const krwOf = (o) => (o.price == null ? null : o.price * (o.cur && o.cur !== 'KRW' ? fx.krw[o.cur] ?? NaN : 1));
// 말이 안 되는 가격(1인 3천 원 미만이거나 200만 원 초과, 통화를 모르는 값)은 화면에 내보내지 않고 로그로 알립니다.
{
  const bad = {};
  for (const c of courses.values()) c.offers = c.offers.filter((o) => {
    const k = krwOf(o);
    // 200만 원 초과: 세계에서 가장 비싼 퍼블릭 코스도 1인 ₩150만 안팎이라, 그 위는 단체가·통화 오류로 봐요 (예: 타라 이티 CN¥16,800 = ₩330만).
    if (o.price == null || (Number.isFinite(k) && k >= 3000 && k <= 2000000)) return true;
    bad[o.site] = (bad[o.site] || 0) + 1;
    return false;
  });
  if (Object.keys(bad).length) console.log(`이상한 가격이라 뺀 티타임(예약처별): ${JSON.stringify(bad)}`);
}
// 골프 레슨 상품(라쿠텐 GORA 【レッスン】: 프로 레슨·아카데미)과 연습장(바이골프 '라비돌 골프 연습장')은 골프장 티타임이 아니라 비교 대상에서 뺍니다.
{
  let n = 0;
  for (const [id, c] of courses) if ((c.country === 'JP' && (/\(레슨\)$/.test(c.name || '') || /レッスン/.test(c.nameJa || ''))) || /연습장$/.test(c.name || '')) { courses.delete(id); n++; }
  if (n) console.log(`레슨 상품이라 뺀 골프장: ${n}곳`);
}
// 일본: 라쿠텐 GORA 골프장 상세의 홀 수·파(collectors/geo/jp-course-par.json, gora-course-par.yml 로 받음)로
// 이름에 표시가 없는 쇼트 코스도 찾습니다. 홀당 평균 파가 3.35 이하(9홀 파27~30, 18홀 파54~60)면 파3·쇼트 코스로 봅니다.
const JP_PAR = JSON.parse(await readFile(new URL('../collectors/geo/jp-course-par.json', import.meta.url), 'utf8').catch(() => '{}'));
const isShortJP = (id) => {
  const r = JP_PAR[(String(id).match(/^jp-gora-(\d+)$/) || [])[1]];
  if (!(r && r.h >= 3 && r.p > 0 && r.p / r.h <= 3.35)) return false;
  // 27·36홀 골프장 중 파를 한 라운드(18홀 파72) 기준으로 적은 곳이 있어(예: 36홀 파72), 거리도 봅니다.
  // 거리(한 라운드 기준이라 18홀까지만 나눔)가 홀당 220야드 미만일 때만 쇼트 코스로 봐요. 거리가 없으면 18홀 이하만.
  const yd = Number(String(r.d || '').replace(/[^0-9]/g, '')) || 0;
  return yd ? yd / Math.min(r.h, 18) < 220 : r.h <= 18;
};
const list = [...courses.entries()].map(([id, c]) => {
  c.offers.sort((a, b) => (krwOf(a) ?? 1e15) - (krwOf(b) ?? 1e15));
  if (P3.test([c.name, c.nameEn, c.nameJa].filter(Boolean).join(' ')) || isShortJP(id)) c.p3 = 1;
  return { id, ...c, minPrice: c.offers[0]?.price ?? null, offerCount: c.offers.length, offers: c.offers.filter((o, i) => i < 60 || (o.ag && i < 400)) };
});
await mkdir(outDir, { recursive: true });
const out = path.join(outDir, `real-${date ?? 'all'}.json`);
await writeFile(out, JSON.stringify({ date, builtAt: new Date().toISOString(), ...(args.far ? { far: 1 } : {}), fx, courses: list }));
const by = list.reduce((m, c) => ((m[c.country] = (m[c.country] ?? 0) + 1), m), {});
console.log(`골프장 ${list.length}곳 (${JSON.stringify(by)}), 상품 ${list.reduce((s, c) => s + c.offerCount, 0)}건 → ${out}`);
