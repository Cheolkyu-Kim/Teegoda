// 패키지 원가계산기 엔진: 골프 패키지 상품 설명(텍스트)에서 일정·골프장·호텔·포함 항목을 뽑고,
// 티고다가 매일 모으는 골프장 가격(days/real-<날짜>.json)으로 "직접 예약하면 얼마"를 계산합니다.
// 브라우저(/calc/)와 node 테스트(tests/calc.test.mjs)가 같은 파일을 씁니다. 화면·네트워크 코드는 여기 두지 않아요.
//
// 원칙
// - 가격은 수집한 실제 값만 씁니다. 모르는 값은 비워 두고 '직접 입력'으로 남겨요(추측 금지).
// - 골프 가격은 사이트와 같은 기준: 캐디·카트 포함 1인(tot + 선택 카트비 ko), 기준 다름(nb)·숙박객 전용(guest)·
//   결제 수수료 모름(fu)·9홀 하프(h9) 플랜은 뺍니다.
// - 차이를 '여행사 마진'이라고 부르지 않아요. 패키지에만 들어 있는 항목(송영·수하물·가이드 등)을 따로 보여 줍니다.

const GENERIC = /(골프|golf|클럽|club|컨트리|country|리조트|resort|앤|and|&|cc|gc|c\.c|g\.c|인터내셔널|international|링크스|links|코스|course|the|더)/gi;
// 상품 페이지에서 흔히 쓰는 다른 표기 → 티고다 표기
const ALIAS = [[/센츄리/g, '센추리'], [/프[레리]젠트/g, '플레전트'], [/플레젠트/g, '플레전트'], [/로얄/g, '로열'], [/방파라/g, '방프라'], [/치찬/g, '치찬'], [/크리스탈/g, '크리스털'], [/피닉스\s*골드/g, '피닉스'], [/이스턴\s*스타/g, '이스턴스타'], [/동방/g, '오리엔트']]; // 동방(東方) = Orient: 샤먼 오리엔트 골프
export const norm = (s = '') => {
  let t = String(s).normalize('NFC').toLowerCase();
  for (const [a, b] of ALIAS) t = t.replace(a, b);
  return t.replace(GENERIC, '').replace(/[^0-9a-z가-힣]/g, '');
};

// 도시 이름과 골프장 핵심 이름이 같은 경우(파타야 컨트리클럽 → '파타야')는 'CC·컨트리클럽'이 붙은 경우만 골프장으로 봅니다.
const CITY = new Set(['파타야', '방콕', '후아힌', '치앙마이', '푸켓', '다낭', '나트랑', '하노이', '호치민', '푸꾸옥', '세부', '클락', '마닐라', 'pattaya', 'bangkok', 'huahin', 'phuket', 'danang']);
export const REGION_KEY = { 샤먼: 'xiamen', 하문: 'xiamen', 파타야: 'pattaya', 방콕: 'bangkok', 후아힌: 'huahin', 치앙마이: 'chiangmai', 치앙라이: 'chiangrai', 푸켓: 'phuket', 푸껫: 'phuket', 카오야이: 'khaoyai', 깐짜나부리: 'kanchanaburi', 칸차나부리: 'kanchanaburi', 다낭: 'danang', 나트랑: 'nhatrang', 호치민: 'hcm', 하노이: 'hanoi', 하이퐁: 'hanoi', 하롱: 'hanoi', 푸꾸옥: 'phuquoc',
  // 2027-01-02: 모든 패키지를 직접 예약과 비교하려고 지역을 넓혀요. 골프장 지역 이름(예: '사가현 (후쿠오카 근교·사가)')에 들어 있는 말로 묶고, 공항은 fees.json airports.
  후쿠오카: 'fukuoka', 기타큐슈: 'fukuoka', 하카타: 'fukuoka', 사가: 'fukuoka', 구마모토: 'kumamoto', 미야자키: 'miyazaki', 가고시마: 'kagoshima', 오이타: 'oita', 벳푸: 'oita', 나가사키: 'nagasaki', 오키나와: 'okinawa', 나하: 'okinawa',
  오사카: 'osaka', 고베: 'osaka', 교토: 'osaka', 와카야마: 'osaka', 시라하마: 'osaka', 나고야: 'nagoya', 시즈오카: 'shizuoka', 도쿄: 'tokyo', 나리타: 'tokyo', 요코하마: 'tokyo', 도치기: 'tokyo', 야마나시: 'tokyo', 다카마쓰: 'takamatsu', 다카마츠: 'takamatsu', 가가와: 'takamatsu', 후쿠시마: 'fukushima',
  클락: 'clark', 마닐라: 'manila', 타가이타이: 'manila', 세부: 'cebu', 코타키나발루: 'kotakinabalu', 사바: 'kotakinabalu', 쿠알라룸푸르: 'kualalumpur', 슬랑오르: 'kualalumpur', 발리: 'bali', 비엔티안: 'vientiane', 시엠립: 'siemreap', 씨엠립: 'siemreap', 프놈펜: 'phnompenh', 괌: 'guam',
  하이커우: 'haikou', 해구: 'haikou', 싼야: 'sanya', 산야: 'sanya', 칭다오: 'qingdao', 웨이하이: 'weihai', 옌타이: 'yantai', 연태: 'yantai', 쿤밍: 'kunming', 곤명: 'kunming', 상하이: 'shanghai', 광저우: 'guangzhou', 선전: 'shenzhen', 심천: 'shenzhen', 구이린: 'guilin', 계림: 'guilin',
  // 2027-01-02 (2차): 지역 더 잇기. 짧은 한자 읽기(청도·위해·동경)는 다른 말과 겹쳐서 pkg-diy의 상품명 전용 목록에 둬요.
  도쿠시마: 'tokushima', 자카르타: 'jakarta', 보고르: 'jakarta', 싱가포르: 'singapore', 타이페이: 'taipei', 타이베이: 'taipei', 타오위안: 'taipei',
  오아후: 'honolulu', 호놀룰루: 'honolulu', 골드코스트: 'brisbane', 브리즈번: 'brisbane', 제남: 'jinan', 염성: 'yancheng', 옌청: 'yancheng', 정저우: 'zhengzhou', 푸저우: 'fuzhou', 복주: 'fuzhou', 벳부: 'oita', 치바: 'tokyo',
  히로시마: 'hiroshima', 마쓰야마: 'matsuyama', 마츠야마: 'matsuyama', 에히메: 'matsuyama', 센다이: 'sendai', 미야기: 'sendai', 가나자와: 'komatsu', 이시카와: 'komatsu', 고마츠: 'komatsu', 고마쓰: 'komatsu', 가오슝: 'kaohsiung', 타이중: 'taichung', 다롄: 'dalian', 대련: 'dalian' };
export const regionOf = (area = '', sub = '') => { const a = (area.split(' > ')[1] || area) + ' ' + (sub || ''); for (const [k, v] of Object.entries(REGION_KEY)) if (a.includes(k)) return v; return ''; };

// 계산기 가격표(buildCalcIndex)로 골프장 목록(이름 → id)을 만듭니다. 국내는 패키지 대상이 아니라 뺍니다.
export function catalogOf(index) {
  const out = [];
  for (const c of index.courses || []) {
    if (c.country === 'KR') continue;
    const keys = new Set();
    for (const n of [c.name, c.nameEn]) { const k = norm(n); if (k.length >= 2) keys.add(k); }
    // '푸젠 샤먼 오리엔트 골프'처럼 앞에 성·도시 이름이 붙은 이름은 지역 말을 뗀 이름('오리엔트')으로도 찾아요.
    const place = `${c.area} ${c.sub || ''}`;
    const core = String(c.name).split(/\s+/).filter((w) => !(w.length >= 2 && place.includes(w))).join(' ');
    const kc = norm(core); if (kc.length >= 3 && core !== c.name) keys.add(kc);
    out.push({ id: c.id, name: c.name, nameEn: c.nameEn || '', country: c.country, area: c.area || '', sub: c.sub || '', keys: [...keys] });
  }
  return out;
}

const cityRe = (k) => new RegExp(k + '\\s*(?:c\\.?c\\b|컨트리|country)', 'i');

// 상품 설명에서 골프장을 찾습니다. 긴 이름부터 맞춰서 '파타야 컨트리클럽'과 '파타야'가 겹치지 않게 해요.
// 패키지 모아보기의 나라 묶음 → 골프장 목록의 나라 코드. 목록에서 '원가 계산'으로 들어오면 그 나라 골프장만 찾아요(사이트 메뉴에 적힌 다른 나라 지명 오인 방지).
export const GROUP_CODES = { 일본: ['JP'], 태국: ['TH'], 베트남: ['VN'], 필리핀: ['PH'], 말레이시아: ['MY'], '인도네시아·싱가포르': ['ID', 'SG'], 라오스: ['LA'], 캄보디아: ['KH'], 대만: ['TW'], '중국·홍콩·마카오': ['CN', 'HK', 'MO'], '괌·사이판': ['GU', 'MP'], '하와이·미주': ['US'], '호주·뉴질랜드': ['AU', 'NZ'] };
// 상품명에 적힌 도시가 골프장 목록의 지역 이름과 다를 때(기타큐슈는 후쿠오카현) 쓰는 별칭.
const CITY_ALIAS = { 기타큐슈: '후쿠오카', 하카타: '후쿠오카', 벳푸: '오이타', 유후인: '오이타', 우베: '야마구치', 나하: '오키나와', 미야코: '오키나와', 이시가키: '오키나와', 시라하마: '와카야마', 다카마츠: '가가와', 다카마쓰: '가가와', 마쓰야마: '에히메', 삿포로: '홋카이도', 하코다테: '홋카이도', 센다이: '미야기', 나고야: '아이치', 고베: '효고' };
const PLACE = /가고시마|미야자키|나가사키|구마모토|오이타|사가현|후쿠오카|기타큐슈|오키나와|오사카|고베|교토|나고야|도쿄|홋카이도|북해도|삿포로|시즈오카|우베|야마구치|도쿠시마|다카마츠|다카마쓰|마쓰야마|시라하마|와카야마|니가타|센다이|아오모리|히로시마|오카야마|미야코|이시가키|하이난|하이커우|해구|싼야|산야|하문|샤먼|심천|선전|광저우|청도|칭다오|위해|웨이하이|연태|옌타이|상해|상하이|곤명|쿤밍|계림|구이린|방콕|파타야|후아힌|치앙마이|치앙라이|푸켓|카오야이|우돈타니|칸차나부리|다낭|호치민|하노이|하롱|나트랑|달랏|푸꾸옥|판티엣|클락|마닐라|세부|보홀|따가이따이|바기오|코타키나발루|쿠알라룸푸르|조호르|랑카위|발리|바탐|빈탄|마나도|비엔티안|방비엥|씨엠립|프놈펜|타이베이|타이중|가오슝|괌|사이판|하와이|오아후/;
const areaKeys = (c) => [...String(c.area || '').split(/[^가-힣a-zA-Z]+/), ...String(c.sub || '').split(/[^가-힣a-zA-Z]+/)].map((w) => w.replace(/(현|부|도)$/, '')).filter((w) => w.length >= 2 && !/^(태국|베트남|필리핀|일본|중국|대만|말레이시아|인도네시아|라오스|캄보디아)$/.test(w));
export function findCourses(text, catalog, countries, hint = '') {
  if (countries && countries.length) catalog = catalog.filter((c) => countries.includes(c.country));
  // 상품명(목록에서 넘어온 제목)에 도시·지역이 적혀 있으면 그 지역 골프장만 남겨요. 못 찾으면 틀린 지역을 보여 주는 대신 비워 둬요.
  let hintAreas = null;
  if (hint) { let h = hint; for (const [k, v] of Object.entries(CITY_ALIAS)) if (h.includes(k)) h += ' ' + v;
    const a = new Set(catalog.filter((c) => areaKeys(c).some((w) => h.includes(w))).map((c) => c.country + '|' + c.area)); if (a.size) hintAreas = a;
    // 상품명에 도시가 있는데 그 도시 골프장이 가격표에 없으면(예: 가고시마) 다른 도시 골프장을 대신 쓰지 않아요.
    else if (PLACE.test(h)) return []; }
  const flat = norm(text);
  const hits = [];
  const cands = [];
  for (const c of catalog) for (const k of c.keys) cands.push([k, c]);
  cands.sort((a, b) => b[0].length - a[0].length);
  const seen = new Set();
  for (const [k, c] of cands) {
    if (seen.has(c.id) || k.length < 2) continue;
    // 두 글자 이름(타이 컨트리클럽 → '타이')과 도시 이름과 같은 이름은 'CC·컨트리클럽'이 바로 붙은 경우만 골프장으로 봐요.
    if (CITY.has(k) || (k.length < 3 && !/[a-z]/.test(k))) { if (!cityRe(k).test(text)) continue; } else if (!flat.includes(k)) continue;
    seen.add(c.id); hits.push(c);
  }
  // 여러 나라·지역 골프장이 걸리면 가장 많이 걸린 지역(국가 > 지역)만 남겨요(다른 나라·도시 같은 이름 오인 방지).
  if (hintAreas) hits.splice(0, hits.length, ...hits.filter((h) => hintAreas.has(h.country + '|' + h.area)));
  const cnt = new Map();
  for (const h of hits) { const r = h.country + '|' + h.area; cnt.set(r, (cnt.get(r) || 0) + 1); }
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return hits.filter((h) => h.country + '|' + h.area === top);
}

const num = (s) => Number(String(s).replace(/[^0-9]/g, ''));

// 상품 설명 → 일정·라운드·가격·포함 항목. 찾은 값은 화면에서 고칠 수 있어요.
export function parsePackage(text, catalog, today = new Date(), opts = {}) {
  const t = String(text || '').replace(/\u00a0/g, ' ');
  const nights = (t.match(/(\d{1,2})\s*박\s*(\d{1,2})?\s*일?/) || [])[1];
  const days = (t.match(/\d{1,2}\s*박\s*(\d{1,2})\s*일/) || [])[1];
  const holes = Math.max(0, ...[...t.matchAll(/(\d{2,3})\s*홀/g)].map((m) => +m[1]).filter((h) => h % 18 === 0 && h <= 180));
  const roundM = t.match(/(\d{1,2})\s*(?:회|라운드|라운딩|R\b)/);
  const timesM = t.match(/18\s*홀\s*[*x×X]\s*(\d{1,2})/);
  // '1일 18홀'은 하루 한 라운드라는 뜻이라 박 수만큼 칩니다.
  const daily = /1\s*일\s*18\s*홀/.test(t) && nights;
  const rounds = timesM ? +timesM[1] : daily ? +nights : holes > 18 ? holes / 18 : roundM ? +roundM[1] : holes ? 1 : 0;
  // 상품 본문 가격(기본상품·성인 1인·판매가)을 먼저 둡니다. 페이지의 추천·최근 본 상품 가격이 앞에 오지 않게요.
  const main = [...t.matchAll(/(?:기본\s*상품|성인\s*1\s*인|판매가|상품\s*가격?|1인\s*요금|1인\s*기준)[^\d]{0,24}(\d{1,3}(?:,\d{3}){2,})\s*원/g)].map((m) => num(m[1]));
  const prices0 = [...new Set([...t.matchAll(/(\d{1,3}(?:,\d{3}){2,}|\d{6,8})\s*원/g)].map((m) => num(m[1])).filter((n) => n >= 100000 && n <= 20000000))].sort((a, b) => a - b);
  const prices = [...new Set([...main.filter((n) => n >= 100000 && n <= 20000000), ...prices0])];
  // 날짜: 2026.12.14 / 12/14 / 12월 14일. 연도가 없으면 오늘 이후 가장 가까운 날로 봅니다.
  const dates = [];
  const pushD = (y, m, d) => { if (m < 1 || m > 12 || d < 1 || d > 31) return; if (!y) { y = today.getFullYear(); if (new Date(Date.UTC(y, m - 1, d)) < new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))) y++; } const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (!dates.includes(s)) dates.push(s); };
  for (const m of t.matchAll(/(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/g)) pushD(+m[1], +m[2], +m[3]);
  for (const m of t.matchAll(/(?<![\d.])(\d{1,2})\s*월\s*(\d{1,2})\s*일/g)) pushD(0, +m[1], +m[2]);
  for (const m of t.matchAll(/(?<![\d./:])(\d{1,2})\/(\d{1,2})(?![\d/])/g)) pushD(0, +m[1], +m[2]);
  dates.sort();
  // '출발 : 2026.12.27' 처럼 출발일이 적혀 있으면 그 날을 맨 앞에 둡니다.
  const depM = t.match(/출발(?:일)?\s*[:：]?\s*(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/);
  if (depM) { const d = `${depM[1]}-${depM[2].padStart(2, '0')}-${depM[3].padStart(2, '0')}`; dates.splice(dates.indexOf(d), dates.includes(d) ? 1 : 0); dates.unshift(d); }
  const lines = t.split(/\n|·|\|/).map((s) => s.trim()).filter(Boolean);
  const hotels0 = [...new Set(lines.filter((l) => /(호텔|hotel|리조트|resort|인스파이어드|레지던스|residence)/i.test(l) && !/(골프|golf|조식|포함|불포함|체크|예정|\+|라인업|기획전|특가)/i.test(l) && l.length >= 5 && l.length <= 40 && !/(예약|니다|해요|세요|[.!?]$)/.test(l)).map((l) => l.replace(/^[\s\-•*·\d.)]+/, '').replace(/^(숙박|호텔|숙소)\s*[:：]\s*/, '')))].slice(0, 12);
  // 줄 안에 섞인 호텔 이름도 뽑아요: '방콕 시내 5성 JC 케빈 사톤 호텔 + 명문골프장 …' → 'JC 케빈 사톤 호텔'.
  const GEN = /^(방콕|파타야|시내|전일정|5성급?|4성급?|특급|최고급|명문|프리미엄|숙박|숙소|\d+박|[가-힣]*\d+성급?)$/;
  const inl = [...t.matchAll(/((?:[A-Za-z가-힣0-9&'.-]+[ \t]){1,5})(호텔|리조트|hotel|resort)(?![가-힣])/gi)].map((m) => {
    const ws = m[1].trim().split(/\s+/); while (ws.length && (GEN.test(ws[0]) || /(\d|원$)/.test(ws[0]))) ws.shift();
    return ws.length ? `${ws.join(' ')} ${m[2]}` : '';
  }).filter((h) => h && !/(골프|golf|예약|포함|항공)/i.test(h));
  // 후기·안내 문장(# ■ … [more], '자세히 보기', '라운드 후에는 호텔 수영장')과 '시내 특급 호텔'처럼 이름 없는 호텔은 빼요.
  const JUNK = /[#■□▶…\[\],]|자세히|보기|머물|수영장|후에는|좋았|재밌|있어요|라운드|관광|2인\s*1실/;
  const hasName = (h) => { const ws = h.replace(/\(.*?\)/g, ' ').trim().split(/\s+/).filter((w) => !GEN.test(w) && !/^(호텔|리조트|hotel|resort|특급|고급|시내|숙박)$/i.test(w)); return ws.length > 0; };
  const cand = [...new Set([...hotels0, ...inl])].map((h) => h.trim()).filter((h) => h && !JUNK.test(h) && hasName(h));
  // 같은 호텔이 여러 번 적히면(앞 두 단어가 같으면) 가장 짧은 이름 하나만 남겨요.
  const byHead = new Map();
  for (const h of cand) { const k = h.split(/\s+/).slice(0, 2).join(' '); if (!byHead.has(k) || h.length < byHead.get(k).length) byHead.set(k, h); }
  const hotels = [...byHead.values()].slice(0, 12);
  const inc = (re) => { const l = lines.find((x) => re.test(x)); if (!l) return null; return /(불포함|미포함|별도|제외|not\s*incl)/i.test(l) ? false : true; };
  const flight = (t.match(/\b(VZ|VJ|7C|LJ|TW|BX|ZE|RS|KE|OZ|TG|VN|5J|PR|Z2)\s?\d{2,4}\b/g) || []).map((s) => s.replace(/\s/, ''));
  const courses = catalog ? findCourses(t, catalog, opts.countries, opts.hint) : [];
  // 등급(가성비·실속 등)마다 고를 수 있는 골프장이 따로 있으면 줄 단위로 묶어요. 'A: 골프장1 / 골프장2 중 택' 꼴.
  const tiers = [];
  if (catalog) for (const l of t.split('\n')) {
    const m = l.match(/^\s*[\[(]?([^:：\])]{1,12})[\])]?\s*[:：]/);
    if (!m) continue;
    const cs = findCourses(l, courses);
    if (cs.length < 2) continue;
    const label = m[1].trim();
    const pm = t.match(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\d\\n]{0,10}(\\d{1,3}(?:,\\d{3}){2,}|\\d{6,8})\\s*원'));
    tiers.push({ label, price: pm ? num(pm[1]) : null, courses: cs.map((c) => c.id) });
  }
  // 상품에 적힌 골프장 이름 중 티고다 가격표에서 못 찾은 것('동방/남태무/천주CC' 꼴)을 따로 알려요.
  const named = new Set();
  for (const m of t.matchAll(/((?:[가-힣A-Za-z]{2,10}\s*\/\s*)+[가-힣A-Za-z]{2,10})\s*(?:CC|GC|C\.C|골프클럽|컨트리클럽)/gi)) for (const n of m[1].split('/')) named.add(n.trim());
  for (const m of t.matchAll(/([가-힣]{2,10})\s*(?:CC|GC|C\.C)(?![a-z])/gi)) named.add(m[1]);
  const unmatched = [...named].filter((n) => n.length >= 2 && !findCourses(n + ' CC', courses).length && !/^(골프|명문|프리미엄|다색)$/.test(n));
  // 출발일별 가격표('1,550,000원 2026/12/22 예약가능' 꼴)가 있으면 날짜 → 가장 싼 1인 가격으로 모아요.
  const datePrices = {};
  for (const m of t.matchAll(/(\d{1,3}(?:,\d{3}){2,})\s*원\s*(20\d{2})[./-](\d{1,2})[./-](\d{1,2})/g)) {
    const d = `${m[2]}-${m[3].padStart(2, '0')}-${m[4].padStart(2, '0')}`, v = num(m[1]);
    if (!datePrices[d] || v < datePrices[d]) datePrices[d] = v;
  }
  return {
    tiers, unmatched, datePrices,
    nights: nights ? +nights : 0, days: days ? +days : 0, rounds, holes, prices, dates, hotels,
    flights: [...new Set(flight)],
    includes: {
      flight: inc(/(항공|왕복\s*항공|항공권)/), hotel: inc(/(숙박|호텔)/), breakfast: inc(/조식/),
      baggage: inc(/(수하물|골프백|위탁)/), transfer: inc(/(송영|픽업|샌딩|차량|전용\s*차)/),
      caddieTip: inc(/(캐디\s*팁|캐디팁)/), guide: inc(/(가이드|인솔)/), lunch: inc(/(중식|점심)/),
    },
    courses: courses.map((c) => ({ id: c.id, name: c.name, area: c.area, country: c.country })),
    region: courses[0] ? regionOf(courses[0].area, courses[0].sub) : '',
    country: courses[0]?.country || '',
  };
}

const plus = (d, n) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const addDays = plus;
// 출발일 다음 날부터 라운드 수만큼 하루 한 번(마지막 밤을 넘지 않게).
export const playDatesOf = (dep, rounds, nights) => Array.from({ length: Math.max(0, Math.min(rounds, nights || rounds)) }, (_, i) => plus(dep, i + 1));

const fxOf = (fx = {}) => (cur) => (cur === 'KRW' ? 1 : cur === 'JPY' ? fx.jpyKrw : cur === 'THB' ? fx.thbKrw : cur === 'VND' ? fx.vndKrw : cur === 'USD' ? fx.usdKrw : fx.krw?.[cur]) || null;
// 2027-01-02: 일본 골프장(라쿠텐·아코디아·자란)은 캐디 없이 카트 포함 가격이라 tot(캐디·카트 더한 값)가 비어 있어서 계산기에서 다 빠졌어요.
// 사이트 일본 화면과 같은 기준으로, 세금 포함 플레이 요금 + 2인 할증(f2)을 써요. 2인으로 못 치거나(pmin>2·x2) 조인(g2)·나이 한정·컴페 플랜은 빼요.
const jpUsable = (o) => o.price > 0 && !o.nb && !o.guest && !o.fu && !o.h9 && o.round !== '0.5R' && (o.pmin || 1) <= 2 && (o.pmax || 4) >= 2 && !o.x2 && !o.g2 && !o.ag && !o.compe;
function localTotal(c, o) {
  if (o.tot == null && o.cur === 'JPY' && c.country === 'JP') return jpUsable(o) ? o.price + (o.f2 || 0) : null;
  return usable(o) ? o.tot + (o.ko || 0) : null;
}
const usable = (o) => o.price > 0 && o.tot != null && !o.nb && !o.guest && !o.fu && !o.h9 && o.round !== '0.5R';

// 그 날짜 파일에서 골프장 하나의 최저가(캐디·카트 포함 1인, 원). 없으면 null.
// 통화가 섞여 있으니 반드시 원으로 바꾼 값끼리 비교해요. 환율을 모르는 통화는 숫자 그대로 쓰지 않고 뺍니다(2026-12-22 환전 실수 재발 방지).
export function bestOffer(day, id) {
  const c = (day.courses || []).find((x) => x.id === id || String(x.id).split('+').some((p) => String(id).split('+').includes(p)));
  if (!c) return null;
  const k = fxOf(day.fx);
  let best = null;
  for (const o of c.offers || []) {
    const loc = localTotal(c, o); if (loc == null) continue;
    const r = k(o.cur); if (!r) continue;
    const v = loc * r;
    if (!best || v < best.krw) best = { krw: Math.round(v), site: o.site, cur: o.cur, local: loc, time: o.time || '', url: o.url || c.urls?.[o.site] || '' };
  }
  return best;
}

// 계산기용 작은 가격표: 사이트에 올라간 날짜 파일 전체(하루 7MB)를 받지 않도록, 빌드할 때 해외 골프장만
// "골프장 → 날짜 → 최저가(원·예약처·현지 통화 금액)"로 줄여 calc/prices.json 으로 씁니다(scripts/seo-pages.mjs).
export function buildCalcIndex(days) {
  const by = new Map();
  for (const d of days) {
    for (const c of d.courses || []) {
      if (c.country === 'KR' || !c.offers?.length) continue;
      const key = `${c.country}|${c.name}|${c.area}`;
      if (!by.has(key)) by.set(key, { id: c.id, name: c.name, nameEn: c.nameEn || '', country: c.country, area: c.area || '', sub: c.sub || '', p: {} });
      const e = by.get(key);
      e.id = c.id; if (!e.nameEn && c.nameEn) e.nameEn = c.nameEn;
      const b = bestOffer({ fx: d.fx, courses: [c] }, c.id);
      if (b) e.p[d.date] = [b.krw, b.site, b.cur, b.local];
    }
  }
  return { builtAt: new Date().toISOString(), dates: days.map((d) => d.date).sort(), courses: [...by.values()].filter((e) => Object.keys(e.p).length) };
}

// 골프장 × 라운드 날짜 가격표. 그 날짜 가격이 아직 없으면(수집 범위 밖) 같은 요일의 가장 가까운 날짜 가격을 쓰고 sub 로 표시해요.
export function golfTable({ courses, playDates, index }) {
  const byId = new Map(index.courses.map((c) => [c.id, c]));
  const avail = index.dates;
  const near = (d) => {
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    return avail.filter((x) => new Date(`${x}T00:00:00Z`).getUTCDay() === dow)
      .sort((a, b) => Math.abs(new Date(a) - new Date(d)) - Math.abs(new Date(b) - new Date(d)));
  };
  return playDates.map((d) => {
    let sub = false;
    const cells = courses.map((c) => {
      const e = byId.get(c.id); if (!e) return { id: c.id, name: c.name, best: null };
      let used = d, v = e.p[d];
      if (!v) { for (const x of near(d)) if (e.p[x]) { used = x; v = e.p[x]; break; } if (v) sub = true; }
      return { id: c.id, name: c.name, best: v ? { krw: v[0], site: v[1], cur: v[2], local: v[3], date: used } : null };
    });
    return { date: d, sub, cells };
  });
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };
// 라운드 날마다 고를 수 있는 골프장 중 가장 싼 곳 / 중간값 / 가장 비싼 곳을 골랐을 때의 1인 골프 합계.
export function golfScenarios(rows) {
  const out = { min: 0, mid: 0, max: 0, missing: 0, picks: { min: [], max: [] } };
  for (const r of rows) {
    const v = r.cells.filter((c) => c.best).map((c) => c.best.krw);
    if (!v.length) { out.missing++; continue; }
    out.min += Math.min(...v); out.mid += median(v); out.max += Math.max(...v);
    out.picks.min.push(r.cells.filter((c) => c.best).reduce((a, b) => (b.best.krw < a.best.krw ? b : a)).name);
    out.picks.max.push(r.cells.filter((c) => c.best).reduce((a, b) => (b.best.krw > a.best.krw ? b : a)).name);
  }
  return out;
}

// 차량 1인 금액: 공항 왕복 + 라운드 날 골프장 왕복, 차량은 일행(group)이 나눠 냅니다.
export function transferCost(fees, country, region, rounds, group) {
  const T = fees?.transfer?.[country];
  if (!T) return null;
  const air = T.regions?.[region]?.airport;
  const items = [];
  if (air) items.push({ label: '공항↔숙소 왕복', krw: air.krw * 2, src: air.src, from: air.from, url: air.url });
  if (T.golfDay && rounds) items.push({ label: `숙소↔골프장 왕복 ${rounds}일 (${T.golfDay.car})`, krw: T.golfDay.krw * rounds, src: T.golfDay.src });
  const car = items.reduce((a, b) => a + b.krw, 0);
  return { items, car, perPerson: Math.round(car / Math.max(1, group || 4)), group: group || 4, airportMissing: !air };
}

// 모든 항목을 더해 1인 원가를 냅니다. 비어 있는 항목(null)은 합계에 넣지 않고 missing 으로 알려요.
export function totalOf(parts) {
  let sum = 0; const missing = [];
  for (const [k, v] of Object.entries(parts)) { if (v == null || Number.isNaN(v)) missing.push(k); else sum += v; }
  return { sum: Math.round(sum), missing };
}
