// prototype/real-template.html 에 합친 데이터(real-<날짜>.json, 여러 개 가능)를 넣어 한 파일짜리 prototype/real.html 을 만듭니다.
// 사용법: node scripts/embed-data.mjs [--max-offers 25] [--split site] real-2026-12-05.json [real-2026-12-06.json ...]
//   --split 폴더: 한 파일 대신 폴더/index.html + 폴더/days/*.json 으로 나눠 만듭니다(날짜가 많을 때).
import { markNine } from './nine-hole.mjs';
import { markLate } from './daylight.mjs';
import { driveOf } from './drive/lib.mjs';
import { overseasCourseEn } from './overseas-names.mjs';
import { krNamesI18n } from './kr-names-i18n.mjs';
import { subRank, subEnglish } from './overseas-sub.mjs';
import { readFile, writeFile, mkdir, cp, copyFile } from 'node:fs/promises';
import { blendRatings } from './ratings.mjs';
import { readFileSync } from 'node:fs';
import { unifyBasis, checkBasis } from './price-basis.mjs';
import { buildSeoPages, page as seoPage } from './seo-pages.mjs';
import { buildCalcPage } from './calc-page.mjs';
import { isHalf } from './half.mjs';
import { markDoubtful } from './new-sources.mjs';
const argv = process.argv.slice(2);
let maxOffers = 25;
const i = argv.indexOf('--max-offers');
if (i >= 0) { maxOffers = Number(argv[i + 1]); argv.splice(i, 2); }
let split = null;
const si = argv.indexOf('--split');
if (si >= 0) { split = argv[si + 1]; argv.splice(si, 2); }
// 같은 골프장을 출처끼리 하나로 묶습니다: 이름을 정규화(CC/GC/(P)/회원제 표기 등 제거)하고 같은 상위 지역이면 같은 골프장으로 봅니다.
const norm = (s = '') => s
  .replace(/\|.*/, '')
  // '샤인데일 컨트리 클럽'처럼 띄어 쓴 표기도 '컨트리클럽'으로 떼어지게 낱말 사이 공백을 먼저 붙입니다.
  .replace(/(컨트리|골프|골프앤)\s+(클럽|리조트|코스)/g, '$1$2')
  .replace(/\((구|舊)[^)]*\)/g, '')
  .replace(/\((P\d*|대중제|회원제|퍼블릭|정규)\)/g, '')
  .replace(/골프존\s*카운티/g, '골프존') // '골프존카운티 안성H' = '골프존 안성H'
  .replace(/CC|GC|C\.C|G\.C|컨트리클럽|골프클럽|골프앤리조트|골프리조트|리조트|골프장|골프|클럽/gi, '')
  .replace(/[\s()\-·&._]/g, '')
  .toLowerCase();
const topArea = (a = '') => a.split(' > ')[0];
const cleanName = (s) => s.replace(/\s*\|.*/, '').replace(/\s*\((P\d*)\)/g, '').trim();
// 조인처럼 지역 체계가 다른 출처는 괄호 안 코스명까지 떼고 이름만으로 맞춥니다. 후보가 딱 하나일 때만 묶습니다.
const loose = (s = '') => norm(s.replace(/\([^)]*\)/g, '').replace(/\s+(P|퍼블릭|대중제)$/i, ''));
// 같은 이름이라도 9홀 퍼블릭은 따로 운영되는 다른 골프장이라 묶지 않습니다(예: 코리아 vs 코리아 퍼블릭 9홀).
// 이름에 (P9)·퍼9·(9홀) 표기가 있거나, 티타임이 모두 9홀이면서 같은 이름의 18홀 골프장이 따로 있을 때 9홀로 봅니다.
const NINE = /\(P9\)|\(퍼9\)|[-\s]?퍼9|\(9홀\)|\(9H\)|퍼블릭\(9홀\)|\s*9\s*[xX×*]\s*2/gi;
const nineMark = (c) => c.country === 'KR' && new RegExp(NINE.source, 'i').test(c.name);
const nineLay = (c) => c.country === 'KR' && c.offers.length > 0 && c.offers.every((o) => /9\s*홀/.test(o.layout || ''));
const strip9 = (s = '') => s.replace(NINE, '');
const tail9 = (k) => k.endsWith('|9');
const n9 = (c) => norm(strip9(c.name));
// 해외(한국·일본 밖) 나라: 바이골프·라쿠텐 해외·골프T 골프장을 같은 나라의 다른 출처 골프장과 이름·좌표로 묶습니다.
const ovc = (k) => !!k && k !== 'KR' && k !== 'JP';
const HIDDEN = /비공개|가명/;
const fam = (c) => c.id.split('-').slice(0, 2).join('-');
// 대한민국 골프장의 시·군(예: 여주). 예약처가 준 주소·지역에서만 뽑고, 없으면 이름 앞에 붙은 지명(예: '여주(비공개)', '부산 컨트리클럽')을 씁니다.
const KR_METRO = /^(서울|부산|대구|인천|광주|대전|울산|세종)/;
const KR_BROAD = /^(한강이남|강북\/경춘|원주\/영동|충청|영남|호남|주소|경기|강원|충북|충남|전북|전남|경북|경남|전라|경상|제주)$|^(경기|강원|충청|전라|경상)(남부|북부|서부|동부|도)$|권역$|(남부|북부|서부|동부)권?$|^(충청|대전|인천)권$|특별자치/;
// 시·군 이름(이름 앞 지명을 쓸 때 이 목록에 있는 것만 씁니다).
const KR_SIGUN = new Set('서울 부산 대구 인천 광주 대전 울산 세종 수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 양주 포천 여주 연천 가평 양평 곤지암 청평 춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 고성 양양 청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양 천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안 전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안 목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안 포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 군위 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉 창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 남해 하동 산청 함양 거창 합천 기장 강화 제주 서귀포 강촌 남이천 영종 송도'.split(' '));
const krCityOf = (a = '') => {
  a = String(a).trim();
  if (!a) return '';
  if (a.includes(' > ')) {
    const t = a.split(' > ')[1].trim();
    return /^[가-힣]{1,}$/.test(t) && !/^(중|동|서|남|북)$/.test(t) && !/(읍|면|동|리)$/.test(t) ? t.replace(/(시|군)$/, '') : '';
  }
  const w = a.split(/\s+/);
  if (w.length >= 2) { const m = w[0].match(KR_METRO); if (m) return m[1]; return /[가-힣]+(시|군)$/.test(w[1]) ? w[1].replace(/(시|군)$/, '') : ''; }
  // '충주권'·'대전권'처럼 '권'은 그 도시 근처라는 뜻이라 시·군으로 쓰지 않습니다(천룡은 '충주권'이지만 진천에 있어요).
  if (KR_BROAD.test(a) || /권$/.test(a)) return '';
  const m = a.match(/^([가-힣]{2,}?)(시|군)?$/);
  return m && !/(남부|북부|서부|동부)$/.test(m[1]) ? m[1] : '';
};
// 골프장 좌표로 확인한 시·군(collectors/geo/kr-course-city.json)과 시·군 → 시·도 표.
const KR_GEO = JSON.parse(await readFile(new URL('../collectors/geo/kr-course-city.json', import.meta.url), 'utf8')).courses;
const KR_NAMEFILE = JSON.parse(await readFile(new URL('../collectors/geo/kr-course-names.json', import.meta.url), 'utf8'));
const KR_NAMES = KR_NAMEFILE.names, KR_DISPLAY = KR_NAMEFILE.display || {};
// 골프장이 아닌 곳(연습장)과 파3·쇼트 코스 확인표(collectors/geo/course-kind.json, 구글 지도·공식 페이지로 확인한 근거 포함).
const KIND = JSON.parse(await readFile(new URL('../collectors/geo/course-kind.json', import.meta.url), 'utf8'));
const kindSet = (arr = []) => new Set(arr.map((x) => `${x.cc}|${norm(x.name)}`));
const NOT_COURSE = kindSet(KIND.notCourse), KIND_P3 = kindSet(KIND.p3), KIND_H9 = kindSet(KIND.h9course);
const kindKey = (c) => `${c.country}|${norm(c.name || '')}`;
const KR_SIDO = JSON.parse(await readFile(new URL('../collectors/geo/kr-sigun-sido.json', import.meta.url), 'utf8'));
Object.assign(KR_SIDO, { 군위: '대구', 기장: '부산', 강화: '인천', 영종: '인천', 송도: '인천', 곤지암: '경기', 남이천: '경기', 청평: '경기', 강촌: '강원' });
// 시·군으로 권역을 정합니다. 예약처마다 권역 이름이 달라(예: '경상', '원주/영동') 같은 기준으로 맞춥니다.
const KR_NORTH = new Set('가평 남양주 양주 연천 포천 파주 고양 의정부 동두천 구리 청평'.split(' '));
const KR_EAST = new Set('강릉 동해 속초 삼척 태백 고성 양양'.split(' '));
const krRegionOf = (city, sido) => ({ 경기: KR_NORTH.has(city) ? '경기북부' : '경기남부', 서울: '경기남부', 인천: '경기남부',
  강원: KR_EAST.has(city) ? '강원동부' : '강원서부', 충북: '충청북부', 세종: '충청북부', 충남: '충청남부', 대전: '충청남부',
  전북: '전라북부', 전남: '전라남부', 광주: '전라남부', 경북: '경상북부', 대구: '경상북부', 경남: '경상남부', 부산: '경상남부', 울산: '경상남부', 제주: '제주' })[sido] || '';
const krFam = (a = '') => /경기|서울|인천|한강|강북/.test(a) ? '경기' : /강원|원주/.test(a) ? '강원' : /충청|충북|충남|대전|세종/.test(a) ? '충청' : /전라|전북|전남|호남/.test(a) ? '전라' : /경상|경북|경남|영남|부산|대구|울산/.test(a) ? '경상' : /제주/.test(a) ? '제주' : '';
const FAM_OF = { 경기: '경기', 서울: '경기', 인천: '경기', 강원: '강원', 충북: '충청', 충남: '충청', 대전: '충청', 세종: '충청', 전북: '전라', 전남: '전라', 광주: '전라', 경북: '경상', 경남: '경상', 부산: '경상', 대구: '경상', 울산: '경상', 제주: '제주' };
// 골프존카운티 ○○와 이름만 같은 다른 골프장: 운영사 이름을 떼고 묶지 않아요(골프존카운티 구미 = 옛 제이스CC, 구미CC 는 다른 곳).
const GZ_DISTINCT = new Set(['구미']);
function mergeCourses(all) {
  // 좌표로 확인한 시·군 표: 정확한 이름이 없으면 CC·GC·띄어쓰기를 무시한 이름(loose)으로 한 번 더 찾습니다('루트52 컨트리클럽' = '루트52CC').
  const geoLoose = new Map();
  for (const [k, v] of Object.entries(KR_GEO)) { const lk = loose(strip9(k)); if (lk.length >= 2) geoLoose.set(lk, geoLoose.has(lk) && geoLoose.get(lk)[0] !== v[0] ? null : v); }
  for (const c of all) if (c.country === 'KR') { const g = KR_GEO[cleanName(c.name)] || (HIDDEN.test(c.name) ? null : geoLoose.get(loose(strip9(c.name)))); if (g) { c.city = g[0]; c.sido = g[1]; } }
  // 같은 골프장을 예약처마다 다르게 적은 이름은 정식 이름 하나로 바꿔 한 카드로 묶습니다.
  for (const c of all) if (c.country === 'KR') { const n = KR_NAMES[cleanName(c.name)]; if (n) c.name = n; }
  for (const c of all) if (c.country === 'KR' && !c.city) { const k = krCityOf(c.area); if (k && KR_SIGUN.has(k)) c.city = k; }
  const courses = all.filter((c) => !c.loose);
  const split = new Set(courses.filter((c) => c.country === 'KR' && !nineMark(c) && !nineLay(c)).map(n9));
  const groups = new Map();
  const attachLoose = () => {
    const byName = new Map();
    for (const [key, g] of groups) {
      if (!key.startsWith('KR|')) continue;
      // 9홀만 있는 골프장(나눌 18홀 본 코스가 없는 곳)은 9홀 표기가 없는 이름으로도 찾을 수 있게 둡니다.
      const plain9 = tail9(key) && !split.has(key.split('|')[1]);
      for (const b of new Set(g.filter((c) => !HIDDEN.test(c.name)).map((c) => loose(strip9(c.name))))) {
        for (const n of tail9(key) ? (plain9 ? [b + '|9', b] : [b + '|9']) : [b]) {
          if (!byName.has(n)) byName.set(n, new Set());
          byName.get(n).add(key);
        }
      }
    }
    for (const c of all.filter((x) => x.loose)) {
      const n = loose(strip9(c.name)) + (nineMark(c) ? '|9' : '');
      let keys = byName.get(n);
      if (!keys && n.length >= 2) {
        const hits = [...byName.entries()].filter(([k]) => k.length >= 2 && tail9(k) === tail9(n) && (k.startsWith(n) || n.startsWith(k)));
        if (hits.length) keys = new Set(hits.flatMap(([, v]) => [...v]));
      }
      // 운영사 이름 없이 올라온 곳('안성H')은 '골프존 안성H'로도 찾아봅니다.
      // 이때 같은 예약처에 이름이 다른 골프장이 이미 있으면(예: 바이골프 '구미 컨트리클럽'과 '골프존카운티 구미') 다른 곳이라 묶지 않습니다.
      if (!keys && !n.startsWith('존') && !GZ_DISTINCT.has(n)) {
        const k2 = byName.get('존' + n);
        if (k2 && k2.size === 1 && !groups.get([...k2][0]).some((x) => fam(x) === fam(c) && x.name !== c.name)) keys = k2;
      }
      // 이름을 감춘 곳('진천(비공개)')은 어느 골프장인지 몰라 묶지 않습니다.
      if (HIDDEN.test(c.name)) keys = null;
      if (keys && keys.size === 1) groups.get([...keys][0]).push(c);
      else {
        // 이름만으로 묶는 곳끼리도 운영사 이름(골프존) 유무는 무시합니다. 같은 예약처에 이름이 다른 곳이 이미 있으면 따로 둡니다.
        let key = `KRL|${GZ_DISTINCT.has(n.replace(/^존/, '')) ? n : n.replace(/^존/, '')}`;
        if (HIDDEN.test(c.name) || (groups.get(key) || []).some((x) => fam(x) === fam(c) && x.name !== c.name && /골프존/.test(x.name) !== /골프존/.test(c.name))) key = `KRL|${n}|${HIDDEN.test(c.name) ? c.name : ''}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
      }
    }
  };
  const baseKey = (c) => `KR|${norm(strip9(c.name))}|${topArea(c.area)}`;
  // 9홀 골프장은 출처마다 지역 표기가 달라도 이름만으로 묶습니다.
  // 9홀 퍼블릭을 따로 떼는 건 같은 이름의 18홀 이상 본 코스가 따로 있을 때만입니다(예: 코리아 27홀 + 코리아 퍼블릭 9홀).
  // 9홀만 있는 골프장(아세코밸리처럼 9홀×2로 도는 곳)은 표기가 달라도 한 골프장으로 둡니다.
  // 동남아: 바이골프 골프장은 영어 이름이 같은 골프딕 골프장과 묶습니다(딱 한 곳일 때만).
  const en0 = (s = '') => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/golf|country|club|resort|course|links|and|the|&|[^a-z0-9]/g, '');
  // 'Lao Country Club'·'Sea Links Golf & Country Club'처럼 흔한 말을 빼면 너무 짧아지는 이름은 전체 이름으로 맞춥니다.
  const en = (s = '') => { const e = en0(s); return e.length >= 4 ? e : s.toLowerCase().replace(/[^a-z0-9]/g, ''); };
  // 라쿠텐 GORA 해외(sea-gr-)도 같은 방식으로 묶고, 이름이 안 맞으면 좌표로 묶습니다(서로 가장 가까운 골프장이고 1km 안일 때만).
  const extra = (c) => c.id.startsWith('sea-bg-') || c.id.startsWith('sea-gr-') || c.id.startsWith('sea-gt-') || c.id.startsWith('sea-gk-') || c.id.startsWith('sea-gf-') || c.id.startsWith('sea-gs-');
  const seaEn = new Map();
  for (const c of courses) if (ovc(c.country) && !extra(c)) {
    const k = `${c.country}|${en(c.nameEn || c.name)}`;
    seaEn.set(k, seaEn.has(k) ? null : `${c.country}|${c.id}`);
  }
  const km = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r; return 6371 * Math.hypot(x, y); };
  const baseSea = courses.filter((c) => ovc(c.country) && !extra(c) && hasXY(c));
  const grSea = courses.filter((c) => (c.id.startsWith('sea-gr-') || c.id.startsWith('sea-gs-')) && hasXY(c));
  const nearest = (c, pool) => pool.reduce((best, o) => { const d = km(c, o); return d < best[1] ? [o, d] : best; }, [null, Infinity]);
  const seaXY = new Map();
  for (const g of grSea) {
    const [b, d] = nearest(g, baseSea.filter((o) => o.country === g.country));
    if (b && d <= 1 && nearest(b, grSea.filter((o) => o.country === g.country && o.id.slice(0, 7) === g.id.slice(0, 7)))[0] === g) seaXY.set(g.id, `${b.country}|${b.id}`);
  }
  // 일본: 바이골프·자란·아코디아에서 따로 들어온 골프장을 같은 현의 라쿠텐 GORA 골프장과 묶습니다.
  // 영어 이름(흔한 말 뺀 것) 또는 한국어 이름(띄어쓰기·CC 표기 무시)이 같은 현에서 딱 한 곳일 때만 묶어요.
  // 예: 바이골프 '오션 링크스 미야코지마' = 라쿠텐 '오션링크스 미야코지마', 바이골프 '슈레이 컨트리 클럽' = 라쿠텐 '슈레이 컨트리클럽'.
  const pref = (c) => String(c.area || '').split(' (')[0].trim();
  const jpKo = (s = '') => norm(s.replace(/\([^)]*\)/g, '')).replace(/컨트리|코스/g, '');
  const jpIdx = new Map();
  const jpPut = (k, id) => jpIdx.set(k, jpIdx.has(k) && jpIdx.get(k) !== id ? null : id);
  for (const c of courses) if (c.country === 'JP' && c.id.startsWith('jp-gora-')) {
    if (en0(c.nameEn || '').length >= 3) jpPut(`e|${pref(c)}|${en0(c.nameEn)}`, c.id);
    if (jpKo(c.name).length >= 2) jpPut(`k|${pref(c)}|${jpKo(c.name)}`, c.id);
    if (c.nameEn) jpPut(`f|${pref(c)}|${c.nameEn.toLowerCase().replace(/[^a-z0-9]/g, '')}`, c.id); // 미시마 골프클럽 ≠ 미시마 컨트리클럽처럼 흔한 말까지 봐야 갈리는 곳
  }
  const jpKey = (c) => {
    if (c.country !== 'JP' || c.id.startsWith('jp-gora-')) return null;
    const full = c.nameEn ? jpIdx.get(`f|${pref(c)}|${c.nameEn.toLowerCase().replace(/[^a-z0-9]/g, '')}`) : null;
    if (full) return `JP|${full}`;
    const a = en0(c.nameEn || '').length >= 3 ? jpIdx.get(`e|${pref(c)}|${en0(c.nameEn)}`) : null;
    const b = jpKo(c.name).length >= 2 ? jpIdx.get(`k|${pref(c)}|${jpKo(c.name)}`) : null;
    const id = a || b;
    if (id && (!a || !b || a === b)) return `JP|${id}`;
    // 라쿠텐 GORA 에 없는 날(먼 날짜 등)은 자란·아코디아·바이골프끼리 같은 규칙으로 묶어요. 먼저 나온 골프장이 기준.
    const ks = [en0(c.nameEn || '').length >= 3 ? `e|${pref(c)}|${en0(c.nameEn)}` : null, jpKo(c.name).length >= 2 ? `k|${pref(c)}|${jpKo(c.name)}` : null].filter(Boolean);
    const hit = ks.map((k) => jpOther.get(k)).find(Boolean);
    const anchor = hit || c.id;
    for (const k of ks) if (!jpOther.has(k)) jpOther.set(k, anchor);
    return `JP|${anchor}`;
  };
  const jpOther = new Map();
  const exEn = new Map();
  const ordered = [...courses.filter((c) => !extra(c)), ...courses.filter(extra)];
  for (const c of ordered) {
    const nine = c.country === 'KR' && (nineMark(c) || nineLay(c));
    let bg = (extra(c) && en(c.nameEn || '').length >= 4 ? seaEn.get(`${c.country}|${en(c.nameEn)}`) : null) || seaXY.get(c.id) || null;
    // 기본 출처(골프딕 등)에 없는 골프장은 추가 출처끼리(바이골프·골프세이버스·골프T 등) 영어 이름이 같으면 묶습니다. 먼저 나온 것이 기준이에요.
    if (!bg && extra(c) && en(c.nameEn || '').length >= 4) {
      const k = `${c.country}|${en(c.nameEn)}`;
      if (!exEn.has(k)) exEn.set(k, `${c.country}|${c.id}`);
      bg = exEn.get(k);
    }
    const key = bg || jpKey(c) || (c.country === 'JP' && c.id.startsWith('jp-gora-') ? `JP|${c.id}` : null) || (c.country !== 'KR' ? `${c.country}|${c.id}` : nine ? `KR|${n9(c)}|9` : baseKey(c));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  // 해외: 이름표로 정식 영어 이름이 똑같아진 카드(한 골프장의 코스별 카드, 같은 예약처에 두 번 오른 곳)는 지역이 같으면 한 카드로 합쳐요
  // (사용자 요청 2026-12-10: '같은 골프장이면 하나로 뭉치고 코스별 가격만 다르게'). 기본 출처끼리는 위에서 이름으로 묶지 않아서 여기서 합칩니다.
  // 동남아는 이름표의 정식 이름이 골프장마다 하나뿐이라 지역이 달라도 합쳐요. 예약처마다 지역 나누는 법이 달라(치앙마이/치앙라이, 기타 지역)
  // 지역까지 보면 한 골프장이 카드 두 장으로 갈라집니다(2027-01-01 새 예약처를 붙이며 확인).
  {
    const ONE_NAME = new Set(['TH', 'VN', 'MY', 'ID', 'SG', 'PH', 'KH', 'LA']);
    const first = new Map();
    for (const [key, g] of [...groups]) {
      const c = g[0];
      if (!ovc(c.country) || !c.nameEn) continue;
      const k = `${c.country}|${c.nameEn}|${ONE_NAME.has(c.country) ? '' : String(c.area || '').split(' > ').pop()}`;
      if (!first.has(k)) { first.set(k, key); continue; }
      groups.get(first.get(k)).push(...g);
      groups.delete(key);
    }
  }
  attachLoose();
  const label9 = (key, c) => (!tail9(key) ? c : { ...c, name: split.has(key.split('|')[1]) ? `${cleanName(strip9(c.name)).trim()} 퍼블릭(9홀)` : cleanName(strip9(c.name)).trim() });
  const merged = [...groups.entries()].map(([key, g]) => label9(key, mergeGroup(g)));
  // 주소가 없는 예약처 카드는 같은 나라·같은 이름·같은 지역 카드의 시·군을 빌려 씁니다.
  const subOf = new Map();
  for (const c of merged) if (c.sub && c.country !== 'KR') subOf.set(`${c.country}|${c.name}|${c.area}`, c.sub);
  for (const c of merged) if (!c.sub && c.country !== 'KR' && c.country !== 'JP') { const v = subOf.get(`${c.country}|${c.name}|${c.area}`); if (v) c.sub = v; }
  return merged;
  // 묶을 카드끼리 지역이 다르면: 주소로 시·군을 찾은(sub) 카드들의 지역을 먼저 따르고(주소 기준으로 바로잡힌 지역), 없으면 가장 긴 이름.
  function areaOf(named) {
    const cnt = new Map();
    for (const c of named) if (c.sub) cnt.set(c.area, (cnt.get(c.area) || 0) + 1);
    if (cnt.size) return [...cnt].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
    const known = named.map((c) => c.area).filter((a) => !/기타 지역$/.test(a || ''));
    return (known.length ? known : named.map((c) => c.area)).sort((a, b) => b.length - a.length)[0];
  }
  function mergeGroup(g) {
    if (g.length === 1) return g[0];
    const fam = (c) => c.id.split('-')[1];
    const famCount = g.reduce((m, c) => m.set(fam(c), (m.get(fam(c)) ?? 0) + 1), new Map());
    const rank = (c) => (c.loose ? 2 : c.id.startsWith('kr-ts') || c.id.startsWith('jp-gora-') ? 0 : 1); // 일본은 라쿠텐 GORA 골프장 정보(예약 링크 틀·취소 규정)를 기준으로
    const byPriority = [...g].sort((a, b) => rank(a) - rank(b));
    const base = byPriority[0];
    const de = g.find((c) => fam(c) === 'de');
    const named = g.some((c) => !c.loose) ? g.filter((c) => !c.loose) : g;
    const sea = g.find((c) => c.nameEn) && ovc(base.country);
    const display = sea ? (g.find((c) => c.id.startsWith('sea-gd-')) || g.find((c) => c.nameEn && !extra(c)) || g.find((c) => c.nameEn)).name
      : de ? cleanName(de.name) : base.country === 'JP' ? (g.find((c) => c.nameJa) || base).name // 일본: 사전 표기(라쿠텐·자란 이름)를 우선
      : named.map((c) => cleanName(c.name)).sort((a, b) => a.length - b.length)[0];
    // 같은 출처에 대중제/회원제처럼 여러 상품이 있을 때만 원래 이름을 붙여 구분합니다.
    // (해외 코스별 카드는 빌드에서 o.sub 에 코스 이름을 이미 적어 둬요. 그 이름을 지우지 않고, 골프장 이름과 같은 이름은 붙이지 않아요.)
    const offers = g.flatMap((c) => c.offers.map((o) => (famCount.get(fam(c)) > 1 && !o.sub && c.name !== display ? { ...o, sub: c.name } : o)))
      .sort((a, b) => krwKey(a) - krwKey(b));
    return {
      ...base,
      id: g.map((c) => c.id).sort().join('+'),
      name: display,
      ...(sea ? { nameEn: (g.find((c) => c.id.startsWith('sea-gd-') && c.nameEn) || g.find((c) => c.nameEn)).nameEn } : {}),
      area: areaOf(named),
      // 해외 '지역 > 시·군'(sub): 고른 지역과 같은 카드들에서 가장 많이 나온 값을 씁니다.
      ...((area) => {
        const cnt = new Map();
        for (const c of g) if (c.sub && c.area === area) cnt.set(c.sub, (cnt.get(c.sub) || 0) + 1);
        const sub = [...cnt].sort((a, b) => subRank(base.country, b[0]) - subRank(base.country, a[0]) || b[1] - a[1])[0]?.[0];
        return { sub: sub || undefined };
      })(areaOf(named)),
      // 평점: 예약처별 평점(rsrc)을 모아 두고, 섞는 건 모든 날짜를 합친 뒤 scripts/ratings.mjs 가 합니다.
      ...(() => {
        const m = new Map();
        for (const c of g) for (const x of c.rsrc || []) if (!m.has(x.s) || (x.n || 0) > (m.get(x.s).n || 0)) m.set(x.s, x);
        return m.size ? { rsrc: [...m.values()] } : {};
      })(),
      // 사진: 대표 출처에 없으면 같은 골프장의 다른 예약처 사진을 씁니다(출처 표기도 그 예약처로).
      ...(() => { const p = [base, ...byPriority].find((c) => c.image); return p ? { image: p.image, imgBy: p.imgBy, imgLink: p.imgLink } : {}; })(),
      offers,
      ...(() => { const p = byPriority.find(hasXY); return p ? { lat: p.lat, lng: p.lng } : {}; })(),
      ...(g.some((c) => c.p3) ? { p3: 1 } : {}),
      ...((h) => (h ? { city: h.city, ...(h.sido ? { sido: h.sido } : {}) } : {}))(g.find((c) => c.sido) || g.find((c) => c.city)),
      offerCount: g.reduce((s, c) => s + c.offerCount, 0),
      sources: [...new Set(offers.map((o) => o.site))],
    };
  }
}
// ── 골프장 사진 ──
// 순서: 예약처(CP) 사진 → 같은 골프장이 다른 날짜에 가진 예약처 사진 → 공식 홈페이지 사진(scripts/course-images.json).
// 사진은 내려받지 않고 원래 주소로 띄우며, 화면에 '사진: 출처'와 사진이 나온 페이지 링크를 붙입니다.
// 삭제 요청이 오면 scripts/course-images-blocked.json 에 사진 주소나 골프장 이름을 넣으면 다음 빌드부터 빠집니다.
const hasXY = (c) => c.lat > 1 && c.lng > 1;
const siteLabel = (s = '') => s.replace(/\s*(양도|조인)$/, '').replace(/\(.*?확인\)$/, '');
const BLOCK = JSON.parse(await readFile('scripts/course-images-blocked.json', 'utf8').catch(() => '{}'));
const blockedImg = new Set(BLOCK.images || []), blockedName = new Set((BLOCK.courses || []).map((x) => norm(x)));
// scripts/course-images.json: { "골프장 이름(수집 데이터에 나오는 이름)": { image, page, by } } — 이름 앞에 'TH:' 처럼 국가를 붙이면 그 국가(없으면 대한민국).
const FALLBACK = (JSON.parse(await readFile('scripts/course-images-fallback.json', 'utf8').catch(() => '{}')).photos || []).filter((f) => /^https:/.test(f.image) && !blockedImg.has(f.image));
const OFFICIAL_RAW = JSON.parse(await readFile('scripts/course-images.json', 'utf8').catch(() => '{}'));
const enKey = (s = '') => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/golf|country|club|resort|course|links|and|the|&|[^a-z0-9]/g, '');
const imgKeys = (c) => [`${c.country}|${norm(cleanName(c.name || ''))}`, ...(c.country === 'KR' ? [`KR|${loose(strip9(c.name || ''))}`] : []), ...(c.nameEn && enKey(c.nameEn).length >= 4 ? [`${c.country}|en:${enKey(c.nameEn)}`] : [])];
const OFFICIAL = {};
// { "same": "다른 이름" } 은 같은 골프장의 다른 표기라는 뜻: 그 이름으로 찾은 사진(예약처·공식)을 같이 씁니다.
const SAME = Object.entries(OFFICIAL_RAW).filter(([, v]) => v && v.same);
for (const [k, v] of Object.entries(OFFICIAL_RAW)) { if (!v || !v.image) continue; const m = k.match(/^([A-Z]{2}):(.*)$/); for (const key of imgKeys({ country: m ? m[1] : 'KR', name: m ? m[2] : k })) OFFICIAL[key] ||= v; }
const officialOf = (c) => { for (const k of imgKeys(c)) if (OFFICIAL[k]) return OFFICIAL[k]; return null; };
const okImg = (c) => c.image && /^https:/.test(c.image) && !blockedImg.has(c.image) && !blockedName.has(norm(c.name || ''));
const tagImage = (c) => {
  if (!okImg(c)) { delete c.image; return; }
  if (!c.imgBy) { const o = c.offers.find((x) => x.site) || {}; c.imgBy = siteLabel(o.site) || null; c.imgLink = c.imgLink || o.url || null; }
};
const raw = [];
for (const file of argv) raw.push(JSON.parse(await readFile(file, 'utf8')));
// 다른 날짜까지 포함해 골프장(원래 번호·이름)별로 찾은 예약처 사진을 모아 둡니다.
const seen = new Map();
for (const d of raw) for (const c of d.courses) { tagImage(c); if (c.image) for (const k of [c.id, ...imgKeys(c)]) if (!seen.has(k)) seen.set(k, { image: c.image, imgBy: c.imgBy, imgLink: c.imgLink }); }
for (const [k, v] of SAME) {
  const m = k.match(/^([A-Z]{2}):(.*)$/), cc = m ? m[1] : 'KR', name = m ? m[2] : k;
  const src = imgKeys({ country: cc, name: v.same }).map((x) => seen.get(x) || (OFFICIAL[x] && { image: OFFICIAL[x].image, imgBy: OFFICIAL[x].by || '공식 홈페이지', imgLink: OFFICIAL[x].page || null })).find(Boolean);
  if (src) for (const key of imgKeys({ country: cc, name })) if (!seen.has(key)) seen.set(key, src);
}
const imgStat = { cp: 0, other: 0, official: 0, none: new Map() };
const needRef = [];
// 해외 가격 기준 통일(캐디·카트 포함 1인). scripts/price-basis.mjs 참고.
const DL_W = JSON.parse(readFileSync(new URL('../collectors/geo/weather-ll.json', import.meta.url), 'utf8'));
let nineN = 0, lateN = 0;
const FEES = JSON.parse(readFileSync(new URL('../collectors/fees/overseas-fees.json', import.meta.url), 'utf8')).courses || {};
// 같은 골프장에 통화가 다른 예약처가 묶일 수 있어 원화로 바꾼 값으로 줄 세웁니다.
let FXK = {};
// 환율을 모르는 통화는 원화로 보면(×1) 터무니없이 싸 보여 맨 앞에 올 수 있어, 맨 뒤로 보냅니다.
const krwKey = (o) => (o.price == null ? 1e15 : o.cur && o.cur !== 'KRW' ? (FXK[o.cur] ? o.price * FXK[o.cur] : 1e15) : o.price);
const basisBad = [];
const days = [];
for (const data of raw) {
  FXK = data.fx?.krw || {};
  data.courses = mergeCourses(data.courses);
  {
    // 연습장은 비교 목록에서 빼고, 확인표에 있는 파3·쇼트 코스는 '파3 코스'로 표시합니다.
    const before = data.courses.length;
    data.courses = data.courses.filter((c) => !NOT_COURSE.has(kindKey(c)));
    if (data.courses.length < before) console.log(`${data.date}: 연습장이라 뺀 곳 ${before - data.courses.length}곳`);
    for (const c of data.courses) if (KIND_P3.has(kindKey(c))) c.p3 = 1;
    // 9홀 코스(코스 자체가 9홀): 확인표(h9course)나 예약처 페이지 홀 수(lh:9)로 판정해 '9홀 코스'로 표시하고,
    // 몇 홀 가격인지 안 알려 주는 예약처 가격(hu)은 옵션에만 두고 최저가 비교에서 빼요(scripts/nine-hole.mjs).
    for (const c of data.courses) { if (markNine(c, KIND_H9.has(kindKey(c)))) nineN++; }
  }
  {
    // 주소가 없는 골프장은 이름 앞에 붙은 지명으로 채웁니다(다른 골프장 주소에서 본 시·군 이름이거나 광역시일 때만).
    for (const c of data.courses) if (c.country === 'KR' && !c.city) {
      const geo = KR_GEO[cleanName(c.name)];
      if (geo) { c.city = geo[0]; c.sido = geo[1]; continue; }
      // 지명 뒤에 띄어쓰기·괄호·'비공개'가 올 때만 지명으로 봅니다('수원CC'는 용인, '남서울CC'는 성남이라 붙여 쓴 이름은 쓰지 않아요).
      const m = cleanName(c.name).match(/^([가-힣]{2,4})(?=\s|\(|비공개|인근)/);
      const k = m && KR_SIGUN.has(m[1]) && !/^(서울|수원|남서울|동서울|뉴서울)$/.test(m[1]) ? m[1] : '';
      if (k) { c.city = k; continue; }
      // 이름 앞뒤에 붙여 쓴 시·군(예: '밀양노벨', '인터불고경산', '원더클럽 파주CC', '골프존카운티 구미').
      // 골프장 위치와 다른 경우가 있는 서울·수원·제주·광주는 쓰지 않습니다.
      const nm = cleanName(c.name).replace(/^(골프존(카운티)?|CLUBD|클럽디|클럽72)\s*/i, '').replace(/\s*(CC|GC|cc|gc|컨트리\s*클럽|골프\s*클럽)$/, '');
      const ok = (t) => KR_SIGUN.has(t) && !/^(서울|수원|제주|광주|송도|강촌|영종|곤지암|청평|남이천|강화)$/.test(t) && !/(남서울|동서울|뉴서울)/.test(c.name);
      const cand = [nm.slice(0, 2), nm.slice(0, 3), nm.slice(-2), nm.slice(-3), ...nm.split(/\s+/).slice(1)].filter(ok);
      if (cand.length) c.city = cand[0];
    }
    // 정식 이름: 'CC'·'GC' 같은 말이 빠진 이름(예: '아리지')은 예약처가 함께 준 정식 표기('아리지 CC')에서 찾아 붙입니다.
    const GOLFW = /CC|GC|C\.C|G\.C|골프|컨트리|클럽|리조트|링크스|파빌리온|퍼블릭/i;
    for (const c of data.courses) if (c.country === 'KR' && !GOLFW.test(c.name) && !/비공개|가명/.test(c.name)) {
      const raw = c.id.split('+').map((x) => x.replace(/^kr-[a-z]+-/, '').trim());
      const base = c.name.replace(/\s+/g, '');
      for (const r of raw) {
        const m = r.replace(/\s+/g, '').match(/^(.+?)(컨트리클럽|CC|C\.C|골프클럽|GC|G\.C|골프장)$/i);
        if (!m || m[1] !== base) continue;
        c.name = c.name + (/골프클럽|GC|G\.C/i.test(m[2]) ? 'GC' : 'CC');
        break;
      }
    }
    // 확인한 정식 이름(예: '몽베르' → '몽베르CC').
    for (const c of data.courses) if (c.country === 'KR' && KR_DISPLAY[c.name]) c.name = KR_DISPLAY[c.name];
    // 9홀 골프장(이름에 퍼9·P9 표기가 있는 곳)은 '(9홀)'을 붙입니다. 정규 18홀은 이름만.
    for (const c of data.courses) if (c.country === 'KR' && !/9홀/.test(c.name) && c.id.split('+').every((x) => new RegExp(NINE.source, 'i').test(x))) c.name += ' (9홀)';
    // 시·군을 아는 골프장은 권역도 시·군 기준으로 맞춥니다(예약처 권역이 비었거나 '경상'처럼 넓거나 틀린 경우).
    for (const c of data.courses) if (c.country === 'KR' && c.city) {
      let sido = c.sido || KR_SIDO[c.city] || '';
      // 고성(강원·경남)·광주(경기·광주광역시)처럼 겹치는 이름은 예약처 지역으로 고릅니다.
      if (sido.includes('|')) sido = /^광주(광역시)?\s+\S+구/.test(c.area || '') ? '광주' : sido.split('|').find((s) => FAM_OF[s] === krFam(c.area)) || '';
      const r = krRegionOf(c.city, sido);
      if (r) c.area = r + ' > ' + c.city;
      delete c.sido;
    }
  }
  { const n = markDoubtful(data.courses, data.fx?.krw); if (n) console.log(`${data.date || ''}: 다른 예약처보다 많이 낮아 최저가 비교에서 뺀 요청 예약 가격 ${n}개`); }
  {
    const bs = unifyBasis(data.courses, FEES);
    if (data === raw[0]) console.log(`가격 기준 통일(${data.date || ''}): 해외 ${bs.cards}곳 가격 ${bs.offers}개 · 모두 포함 ${bs.allIn} · 카트비 더함 ${bs.addCart} · 캐디피 더함 ${bs.addCad} · 기준 다름(최저가 제외) ${bs.nb}(그린피만 ${bs.nbNoTot})`, JSON.stringify(bs.bySite));
    // 먼 날짜(far)는 일주일에 한 번 받는 덤이라, 기준이 안 맞는 골프장만 그날에서 빼고 사이트 전체는 멈추지 않습니다.
    if (data.far) {
      const drop = new Set(data.courses.filter((c) => checkBasis([c], FEES).length));
      if (drop.size) { console.log(`${data.date}(먼 날짜): 가격 기준이 분명하지 않아 뺀 골프장 ${drop.size}곳: ${[...drop].slice(0, 5).map((c) => c.name).join(', ')}`); data.courses = data.courses.filter((c) => !drop.has(c)); }
    } else basisBad.push(...checkBasis(data.courses, FEES));
  }
  for (const c of data.courses) {
    if (!okImg(c)) delete c.image;
    if (c.image) { imgStat.cp++; continue; }
    let hit = [...c.id.split('+'), ...imgKeys(c)].map((k) => seen.get(k)).find(Boolean);
    // 대한민국: '몽베르 남코스'와 '몽베르'처럼 한쪽 이름이 다른 쪽으로 시작하면, 그런 골프장이 딱 하나일 때만 같은 곳으로 봅니다(세 글자 이상).
    if (!hit && c.country === 'KR') {
      const n = loose(strip9(c.name || ''));
      const cands = n.length >= 3 ? [...seen.keys()].filter((k) => k.startsWith('KR|') && !k.startsWith('KR|en:') && (() => { const m = k.slice(3); return m.length >= 3 && (m.startsWith(n) || n.startsWith(m)); })()) : [];
      const imgs = [...new Set(cands.map((k) => seen.get(k).image))];
      if (imgs.length === 1) { hit = seen.get(cands[0]); if (process.env.IMG_DEBUG) console.log('이름 앞부분으로 사진 연결:', c.name, '→', cands.join(' / ')); }
    }
    if (hit) { Object.assign(c, hit); imgStat.other++; continue; }
    const of = officialOf(c);
    if (of && of.image && !blockedImg.has(of.image) && !blockedName.has(norm(c.name || ''))) { Object.assign(c, { image: of.image, imgBy: of.by || '공식 홈페이지', imgLink: of.page || null }); imgStat.official++; continue; }
    const k = `${c.country} ${cleanName(c.name || '')}`; imgStat.none.set(k, (imgStat.none.get(k) || 0) + 1);
    // 어디서도 사진을 못 찾은 곳은 모든 날짜를 다 본 뒤 무료 참고 이미지를 넣습니다(아래 needRef).
    if (FALLBACK.length && !blockedName.has(norm(c.name || ''))) needRef.push(c);
  }
  for (const c of data.courses) {
    // 출처마다 최소 몇 개는 남겨서 가격 비교가 되도록 고릅니다.
    const priced = c.offers.filter((o) => o.price > 0);
    for (const o of priced) { if (isHalf(o)) o.h9 = 1; else delete o.h9; } // 9홀(하프) 플랜: 옵션에는 두고 최저가 비교에서는 빼요(scripts/half.mjs)
    // 해 지기 전에 18홀을 끝내기 어려운 늦은 티타임(dk): 옵션에는 '18홀 확인 필요'로 두고 최저가·평소가 비교에서는 빼요(scripts/daylight.mjs).
    { const p = hasXY(c) ? [+c.lat, +c.lng] : DL_W.courses?.[`${c.country}|${c.name}`] || DL_W.areas?.[`${c.country}|${c.area || ''}`];
      lateN += p ? markLate(priced, { country: c.country, lat: +p[0], lng: +p[1], date: data.date }) : 0; }
    const keep = new Set();
    // 해외 여러 코스 골프장(o.sub = 코스)은 코스마다 따로 셉니다: 예약처×코스별 최소 3개, 전체 한도도 코스 수만큼 늘려요.
    const crsOf = (o) => (c.country !== 'KR' && c.country !== 'JP' ? o.sub || '' : '');
    const crsN = Math.max(1, new Set(priced.map(crsOf).filter(Boolean)).size);
    for (const sk of new Set(priced.map((o) => `${o.site}|${crsOf(o)}`))) priced.filter((o) => `${o.site}|${crsOf(o)}` === sk).slice(0, 3).forEach((o) => keep.add(o));
    // 연령 조건 플랜(시니어·39세 이하 등)은 연령 필터가 쓸 수 있도록 몇 개 더 남깁니다.
    priced.filter((o) => o.ag).slice(0, 6).forEach((o) => keep.add(o));
    // 숙박객 전용·9홀(하프) 플랜은 옵션으로 보여 주되, 일반 18홀 플랜 자리를 다 차지하지 않게 일반 플랜을 예약처마다 3개 더 챙겨요.
    for (const sk of new Set(priced.map((o) => `${o.site}|${crsOf(o)}`))) priced.filter((o) => !o.guest && !o.fu && !o.h9 && !o.dk && !o.hu && `${o.site}|${crsOf(o)}` === sk).slice(0, 3).forEach((o) => keep.add(o));
    for (const o of priced) { if (keep.size >= Math.max(maxOffers * crsN, keep.size)) break; keep.add(o); }
    c.offers = priced.filter((o) => keep.has(o)).map((o) => (o.layout ? { ...o, layout: o.layout.replace(/&rarr;/g, '→').replace(/&amp;/g, '&') } : o));
    // 예약처마다 링크가 같으면 골프장 단위로 한 번만 저장해 파일 크기를 줄입니다.
    c.urls = {};
    for (const o of c.offers) if (o.url && !(o.site in c.urls)) c.urls[o.site] = o.url;
    c.offers = c.offers.map((o) => { if (o.url && c.urls[o.site] === o.url) { const { url, ...rest } = o; return rest; } return o; });
    // 숙박객 전용·9홀(하프) 플랜은 최저가에서 빼요. 통화가 섞여 있어 숫자 그대로가 아니라 원화로 가장 싼 가격을 고르고, 통화(minCur)도 함께 남깁니다.
    { const pool = [c.offers.filter((o) => !o.guest && !o.fu && !o.h9 && !o.dk && !o.hu), c.offers.filter((o) => !o.guest && !o.fu), c.offers].find((a) => a.length) || [];
      const m = pool.reduce((a, o) => (a && krwKey(a) <= krwKey(o) ? a : o), null);
      c.minPrice = m?.price ?? null; if (m) c.minCur = m.cur || 'KRW'; }
    // 위치 지도(addons/map)용 좌표: 소수 4자리(약 10m)만 남깁니다.
    if (hasXY(c)) c.ll = [+(+c.lat).toFixed(4), +(+c.lng).toFixed(4)];
    delete c.lat; delete c.lng;
  }
  data.courses = data.courses.filter((c) => c.offers.length);
  days.push(data);
}
days.sort((a, b) => (a.date < b.date ? -1 : 1));
// 대한민국: 어떤 날엔 바이골프·조인 등 한 곳에서만 들어와 이름 정리·시·군 붙이기를 못 한 골프장이 있어요
// (예: 12/24 '샤인데일 컨트리 클럽 · 경기남부' ↔ 다른 날 '샤인데일CC · 강원서부 > 홍천').
// 같은 예약처 이름이 다른 날짜에 정리된 카드로 나온 적이 있으면, 그 이름과 '권역 > 시·군'을 그대로 씁니다(후보가 하나일 때만).
{
  const srcKey = (part) => `${part.split('-').slice(0, 2).join('-')}|${loose(strip9(part.replace(/^kr-[a-z]+-/, '')))}`;
  const learn = new Map();
  for (const d of days) for (const c of d.courses) if (c.country === 'KR' && (c.area || '').includes(' > ') && !HIDDEN.test(c.name)) {
    for (const part of c.id.split('+')) {
      const k = srcKey(part), v = `${c.name}\t${c.area}`;
      if (!learn.has(k)) learn.set(k, new Map());
      learn.get(k).set(v, (learn.get(k).get(v) || 0) + 1);
    }
  }
  let fixed = 0;
  for (const d of days) for (const c of d.courses) if (c.country === 'KR' && !(c.area || '').includes(' > ') && !HIDDEN.test(c.name)) {
    const hits = new Set();
    for (const part of c.id.split('+')) { const m = learn.get(srcKey(part)); if (m) hits.add([...m.entries()].sort((a, b) => b[1] - a[1])[0][0]); }
    if (hits.size !== 1) continue;
    const [name, area] = [...hits][0].split('\t');
    // 같은 날 이미 그 이름의 카드가 있으면 가격을 그 카드로 합칩니다.
    const twin = d.courses.find((x) => x !== c && x.country === 'KR' && x.name === name);
    if (twin) { twin.offers = [...twin.offers, ...c.offers].sort((a, b) => krwKey(a) - krwKey(b)); twin.id += '+' + c.id; twin.offerCount = (twin.offerCount || 0) + (c.offerCount || 0); Object.assign(twin.urls, c.urls); twin.sources = [...new Set([...(twin.sources || []), ...(c.sources || [])])]; twin.minPrice = twin.offers[0]?.price ?? null; c._drop = 1; }
    else { c.name = name; c.area = area; }
    fixed++;
  }
  for (const d of days) d.courses = d.courses.filter((c) => !c._drop);
  if (fixed) console.log(`대한민국: 다른 날짜의 정리된 이름·시·군을 쓴 카드 ${fixed}개`);
}
if (lateN) console.log(`늦은 티타임(해 지기 전 18홀 어려움, 최저가 비교 제외): ${lateN}개`);
if (nineN) console.log(`9홀 코스 표시: 골프장·날짜 ${nineN}건 (몇 홀 가격인지 모르는 가격은 최저가 비교 제외)`);
// 날씨 지점(addons/weather): 좌표(ll)가 없는 골프장은 collectors/geo/weather-ll.json 의 대략 위치(이름으로 찾은 곳, 없으면 지역 중심)를
// wp 로 붙입니다. 날씨는 10km 격자로 묶어 쓰니 소수 2자리만 남겨요. 표에 없는 새 골프장도 같은 지역 중심이 있으면 씁니다.
{
  const W = JSON.parse(await readFile('collectors/geo/weather-ll.json', 'utf8').catch(() => '{}'));
  const tc = W.courses || {}, ta = W.areas || {};
  let n = 0;
  for (const d of days) for (const c of d.courses) {
    if (c.ll) continue;
    const p = tc[`${c.country}|${c.name}`] || ta[`${c.country}|${c.area || ''}`];
    // wa: 골프장 자리가 아니라 지역(시·군, 성·주의 대표 도시) 기준 위치라는 표시. 상세 화면에 '지역 기준 예보'로 밝혀요.
    if (p) { c.wp = [+(+p[0]).toFixed(2), +(+p[1]).toFixed(2)]; if (p[2] !== 'n') c.wa = 1; n++; }
  }
  if (n) console.log(`날씨 지점: 좌표 없는 카드 ${n}개에 대략 위치를 붙였어요`);
}
// 도심에서 골프장까지 차로 걸리는 시간(dt): 주 1회 .github/workflows/drive-times.yml 이 계산해 drive-times 브랜치에 올린 표를 붙입니다.
// 못 읽으면(오프라인 등) 시간 없이 만들고, 시간을 모르는 골프장은 화면에 아무것도 적지 않아요. 환경변수 DRIVE_FILE 로 파일을 직접 줄 수도 있습니다.
const TRAFFIC = JSON.parse(await readFile(new URL('../collectors/geo/city-traffic.json', import.meta.url), 'utf8'));   // 도심별 평소 정체율
const HUBS = JSON.parse(await readFile(new URL('../collectors/geo/city-hubs.json', import.meta.url), 'utf8'));
{
  const T = await (async () => {
    try {
      if (process.env.DRIVE_FILE) return JSON.parse(await readFile(process.env.DRIVE_FILE, 'utf8'));
      const r = await fetch('https://raw.githubusercontent.com/cheolkyu-kim/teegoda/drive-times/drive.json', { signal: AbortSignal.timeout(20000) });
      return r.ok ? await r.json() : {};
    } catch { return {}; }
  })();
  const miss = new Set(), all = new Set();
  for (const d of days) for (const c of d.courses) { const k = `${c.country} ${c.name}`; all.add(k); const v = driveOf(T, c.id, c.country, TRAFFIC); if (v) c.dt = v; else miss.add(k); }
  console.log(`도심에서 걸리는 시간: 골프장 ${all.size}곳 중 ${all.size - miss.size}곳에 붙임`);
  const ov = [...miss].filter((k) => !k.startsWith('KR ')); if (ov.length) console.log(`시간을 모르는 해외 골프장 ${ov.length}곳: ${ov.slice(0, 80).join(', ')}`);
}
// 참고 이미지 나눠 주기: 사진 없는 골프장 이름을 가나다순으로 세운 뒤 사진을 차례로 돌려 씁니다.
// 같은 골프장은 날짜가 달라도 같은 사진이고, 사진이 골고루 쓰여 이웃 카드끼리 잘 겹치지 않아요. 그 골프장 사진이 아니라서 화면에 '참고 이미지'를 표시합니다.
{
  const names = [...new Set(needRef.map((c) => `${c.country}|${norm(c.name || '')}`))].sort();
  const at = new Map(names.map((n, i) => [n, FALLBACK[(i * 5) % FALLBACK.length]]));
  for (const c of needRef) { const f = at.get(`${c.country}|${norm(c.name || '')}`); Object.assign(c, { image: f.image, imgBy: '참고 이미지', imgLink: f.page, imgRef: true }); }
}
console.log(`사진: 예약처 ${imgStat.cp}, 다른 날짜·예약처 ${imgStat.other}, 공식 홈페이지 ${imgStat.official}, 못 찾음(참고 이미지로 채움) ${imgStat.none.size}곳`);
if (imgStat.none.size) console.log(`사진 없는 골프장: ${[...imgStat.none.keys()].sort().join(', ')}`);
// 사진 없는 골프장 목록을 파일로도 남깁니다(공식 홈페이지 사진 찾기에 씀).
// 빌드 검사: 기준(캐디·카트 포함 1인)이 분명하지 않은 해외 가격이 표시 없이 최저가 비교에 들어가면 멈춥니다.
if (basisBad.length) { console.error(`가격 기준 검사 실패 ${basisBad.length}건 (scripts/price-basis.mjs):\n` + [...new Set(basisBad)].slice(0, 30).join('\n')); process.exit(1); }
if (process.env.IMG_MISSING_OUT) await writeFile(process.env.IMG_MISSING_OUT, JSON.stringify([...imgStat.none.keys()].sort(), null, 1));
// 티고다 평점: 여러 예약처 평점을 출처별 습관을 맞춘 뒤 리뷰 수로 섞습니다(scripts/ratings.mjs).
const ratingApi = blendRatings(days.flatMap((d) => d.courses));
console.log(`티고다 평점: ${ratingApi.stats.shown}곳 표시, 리뷰가 적어 숨김 ${ratingApi.stats.hidden}곳, 출처 평균 ${Object.entries(ratingApi.sourceMean).map(([k, v]) => `${k} ${v}`).join(', ')}`);
let tpl = await readFile('prototype/real-template.html', 'utf8');
// 방문 분석 애드온(GA4·클래리티): prototype/addons/analytics/analytics.js 를 <!--ADDON:analytics--> 자리(head)에 넣습니다. 떼려면 그 폴더를 지우면 됩니다.
const analytics = await readFile('prototype/addons/analytics/analytics.js', 'utf8').catch(() => '');
tpl = tpl.replace('<!--ADDON:analytics-->', () => (analytics ? `<script>${analytics.replace(/<\/script/gi, '<\\/script')}</script>` : ''));
// 언어 선택(한/중/일/영) 애드온: prototype/addons/i18n/i18n.js 를 <!--ADDON:i18n--> 자리에 넣습니다.
const i18n = await readFile('prototype/addons/i18n/i18n.js', 'utf8').catch(() => '');
// 해외 시·군 영어 이름(collectors/geo/overseas-places.json)을 언어 애드온보다 먼저 넣어, 영어 화면이 자동 로마자 대신 이 이름을 쓰게 해요.
const subEn = { ...overseasCourseEn(days.flatMap((d) => d.courses)), ...subEnglish(days.flatMap((d) => d.courses)) };
// 대한민국 골프장 이름·시군의 외국어 표기(collectors/geo/kr-names-i18n.json). 표에 없는 새 골프장은 소리대로 적히니 아래 목록을 보고 표에 넣어 주세요.
const krI18n = krNamesI18n(days.flatMap((d) => d.courses));
if (krI18n.missing.length) console.log(`외국어 이름표에 없는 대한민국 골프장 ${krI18n.missing.length}곳: ${krI18n.missing.join(', ')}`);
tpl = tpl.replace('<!--ADDON:i18n-->', () => (i18n ? `<script>window.TG_PLACES=${JSON.stringify(subEn).replace(/</g, '\\u003c')};window.TG_KR=${JSON.stringify(krI18n.data).replace(/</g, '\\u003c')};window.TG_HUBS=${JSON.stringify(Object.fromEntries(Object.entries(HUBS).filter(([k]) => !k.startsWith('_')).flatMap(([, v]) => v.map((h) => [h[0], [h[4], h[5], h[3]]]))))};</script><script>${i18n.replace(/<\/script/gi, '<\\/script')}</script>` : ''));
// 골프장 왕복 차량 애드온: 켜져 있고 파일이 있으면 <!--ADDON:transfer--> 자리에 넣고(실사이트 모드), 없으면 표시만 지웁니다.
// 2026-12-24 사용자 요청으로 모든 국가에서 꺼 두었어요(차량 상품 품질이 아직 부족). 다시 켜려면 SHOW_TRANSFER 를 true 로 바꾸면 됩니다.
// 켤 때는 scripts/privacy-page.mjs 의 제휴 링크 문구에도 '차량 상품'을 다시 적어 주세요.
const SHOW_TRANSFER = false;
const addon = SHOW_TRANSFER ? await readFile('prototype/addons/transfer/transfer.js', 'utf8').catch(() => '') : '';
// 골프장 위치 지도 애드온: 위치 줄을 누르면 사이트 안에서 구글 지도 창을 띄웁니다. 떼려면 prototype/addons/map 폴더를 지우면 됩니다.
const mapAddon = await readFile('prototype/addons/map/map.js', 'utf8').catch(() => '');
// 예약 타이밍 애드온: 결과 화면에 국가 캐디가 '며칠 전에 잡으면 가격이 어땠나'를 알려 줍니다(days/timing.json). 떼려면 prototype/addons/timing 폴더를 지우면 됩니다.
const timingAddon = await readFile('prototype/addons/timing/timing.js', 'utf8').catch(() => '');
tpl = tpl.replace('<!--ADDON:timing-->', () => (timingAddon ? `<script>${timingAddon.replace(/<\/script/gi, '<\\/script')}</script>` : ''));
tpl = tpl.replace('<!--ADDON:map-->', () => (mapAddon ? `<script>${mapAddon.replace(/<\/script/gi, '<\\/script')}</script>` : ''));
// 골프장 날씨 애드온: 검색 날짜의 현지 날씨 예보(site/weather, scripts/weather.mjs). 떼려면 prototype/addons/weather 폴더를 지우면 됩니다.
const wxAddon = await readFile('prototype/addons/weather/weather.js', 'utf8').catch(() => '');
tpl = tpl.replace('<!--ADDON:weather-->', () => (wxAddon ? `<script>${wxAddon.replace(/<\/script/gi, '<\\/script')}</script>` : ''));
tpl = tpl.replace('<!--ADDON:transfer-->', () => (addon ? `<script>${addon.replace(/<\/script/gi, '<\\/script')}</script>\n<script>TeegodaTransfer.config({ live: true, tp: { klook: 'campaign_id=137&marker=816023&p=4110&trs=610720', kkday: 'campaign_id=633&marker=816023&p=9074&trs=610720', kiwitaxi: 'campaign_id=1&marker=816023&p=647&trs=610720', gettransfer: 'campaign_id=147&marker=816023&p=4439&trs=610720', welcomepickups: 'campaign_id=627&marker=816023&p=8919&trs=610720', intui: 'campaign_id=22&marker=816023&p=657&trs=610720', qeeq: 'campaign_id=172&marker=816023&p=4845&trs=610720', getrentacar: 'campaign_id=222&marker=816023&p=5996&trs=610720', economybookings: 'campaign_id=10&marker=816023&p=2018&trs=610720', yesim: 'campaign_id=224&marker=816023&p=5998&trs=610720', saily: 'campaign_id=629&marker=816023&p=8979&trs=610720' } })</script>` : ''));
if (split) {
  // 날짜가 많을 때: index.html + days/index.json + days/real-<날짜>.json 으로 나눠, 화면이 고른 날짜만 불러오게 합니다.
  await mkdir(`${split}/days`, { recursive: true });
  for (const d of days) await writeFile(`${split}/days/real-${d.date}.json`, JSON.stringify(d));
  // ctry: 그날 티타임(가격)이 하나라도 있는 국가. 화면의 국가 목록은 어느 날짜에도 없는 국가를 숨깁니다.
  const index = days.map((d) => ({ date: d.date, builtAt: d.builtAt, ...(d.far ? { far: 1 } : {}), sites: [...new Set(d.courses.flatMap((c) => c.offers.map((o) => o.site)))], ctry: [...new Set(d.courses.filter((c) => c.offers.length).map((c) => c.country))] }));
  await writeFile(`${split}/days/index.json`, JSON.stringify({ days: index }));
  // 티고다 평점 API: 골프장별 점수·리뷰 수·출처별 내역 (/days/ratings.json)
  await writeFile(`${split}/days/ratings.json`, JSON.stringify(ratingApi));
  await writeFile(`${split}/index.html`, tpl);
  // 검색엔진용 파일: 골프장별 정적 페이지(/golf/...), sitemap.xml, robots.txt, 공유 미리보기 이미지(og.png). 사이트 주소는 SITE_URL로 바꿀 수 있어요.
  const site = (process.env.SITE_URL || 'https://teegoda.com/').replace(/\/?$/, '/');
  const n = await buildSeoPages(days, split, site);
  console.log(`${split}/golf/: 골프장 페이지 ${n}개`);
  // 패키지 원가계산기(/calc/): 사용자 요청(2026-12-23)으로 공개 사이트에는 내보내지 않아요. 알파에서만 봐요.
  // 알파 빌드에서만 CALC_PAGE=1 을 줘서 만듭니다.
  if (process.env.CALC_PAGE === '1') await buildCalcPage(days, split, site, seoPage);
  await copyFile('prototype/og.png', `${split}/og.png`).catch(() => {});
  // 티고다 크루 마스코트 그림(로딩·빈 결과·그린 읽기)
  await cp('prototype/crew', `${split}/crew`, { recursive: true }).catch(() => {});
  console.log(`${split}/: ${days.map((d) => `${d.date} ${d.courses.length}곳`).join(', ')}`);
} else {
  const json = JSON.stringify({ days }).replace(/</g, '\\u003c');
  await writeFile('prototype/real.html', tpl.replace('/*DATA*/null', () => json));
  console.log(`prototype/real.html: ${days.map((d) => `${d.date} ${d.courses.length}곳`).join(', ')}`);
}
