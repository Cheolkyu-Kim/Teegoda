// 일본 골프장 정보를 한국어로 바꿉니다.
// - 도도부현 이름 → 한국어 + 대표 도시 (예: 兵庫県 → "효고현 (고베)")
// - 골프장 이름 → scripts/jp-names-ko.json 사전 (없으면 일본어 그대로, nameJa 에 원래 이름 보관)
// - 위도/경도로 가장 가까운 주요 도시와 거리 (예: "고베에서 약 25km")
import { readFileSync } from 'node:fs';

const NAMES = JSON.parse(readFileSync(new URL('./jp-names-ko.json', import.meta.url), 'utf8'));
// 영문 이름: 영문 표기가 들어 있는 이름은 그대로, 나머지는 공식 영문명 관례(헵번식 로마자 + Golf Club 등)로 미리 만들어 둔 사전
const NAMES_EN = JSON.parse(readFileSync(new URL('./jp-names-en.json', import.meta.url), 'utf8'));
// 골프장 위치(라쿠텐 GoraGolfCourseSearch, gora-courses.yml 로 받음): { courseId: [lat, lng] }
const COORDS = JSON.parse(readFileSync(new URL('./jp-courses.json', import.meta.url), 'utf8'));

// 도도부현: [한국어 이름, 괄호에 넣을 대표 도시]
export const PREF_KO = {
  北海道: ['홋카이도', '삿포로'], 青森県: ['아오모리현', '아오모리'], 岩手県: ['이와테현', '모리오카'], 宮城県: ['미야기현', '센다이'],
  秋田県: ['아키타현', '아키타'], 山形県: ['야마가타현', '야마가타'], 福島県: ['후쿠시마현', '고리야마'], 茨城県: ['이바라키현', '도쿄 근교·미토'],
  栃木県: ['도치기현', '우쓰노미야·닛코'], 群馬県: ['군마현', '다카사키'], 埼玉県: ['사이타마현', '도쿄 근교'], 千葉県: ['지바현', '도쿄 근교·나리타'],
  東京都: ['도쿄도', '도쿄'], 神奈川県: ['가나가와현', '요코하마·하코네'], 新潟県: ['니가타현', '니가타'], 富山県: ['도야마현', '도야마'],
  石川県: ['이시카와현', '가나자와'], 福井県: ['후쿠이현', '후쿠이'], 山梨県: ['야마나시현', '후지산·고후'], 長野県: ['나가노현', '가루이자와·나가노'],
  岐阜県: ['기후현', '나고야 근교'], 静岡県: ['시즈오카현', '후지산·시즈오카'], 愛知県: ['아이치현', '나고야'], 三重県: ['미에현', '나고야 근교·이세'],
  滋賀県: ['시가현', '교토 근교'], 京都府: ['교토부', '교토'], 大阪府: ['오사카부', '오사카'], 兵庫県: ['효고현', '고베·오사카 근교'],
  奈良県: ['나라현', '나라·오사카 근교'], 和歌山県: ['와카야마현', '와카야마·시라하마'], 鳥取県: ['돗토리현', '요나고'], 島根県: ['시마네현', '이즈모·마쓰에'],
  岡山県: ['오카야마현', '오카야마'], 広島県: ['히로시마현', '히로시마'], 山口県: ['야마구치현', '후쿠오카 근교·시모노세키'], 徳島県: ['도쿠시마현', '도쿠시마'],
  香川県: ['가가와현', '다카마쓰'], 愛媛県: ['에히메현', '마쓰야마'], 高知県: ['고치현', '고치'], 福岡県: ['후쿠오카현', '후쿠오카'],
  佐賀県: ['사가현', '후쿠오카 근교·사가'], 長崎県: ['나가사키현', '나가사키'], 熊本県: ['구마모토현', '구마모토'], 大分県: ['오이타현', '벳푸·오이타'],
  宮崎県: ['미야자키현', '미야자키'], 鹿児島県: ['가고시마현', '가고시마'], 沖縄県: ['오키나와현', '나하'],
};

// 가까운 도시 계산용 주요 도시(한국 여행객이 아는 도시·공항 위주)
const CITIES = [
  ['삿포로', 43.062, 141.354], ['신치토세 공항', 42.775, 141.692], ['아사히카와', 43.771, 142.365], ['하코다테', 41.769, 140.729], ['오비히로', 42.924, 143.196],
  ['아오모리', 40.822, 140.747], ['모리오카', 39.702, 141.154], ['센다이', 38.268, 140.870], ['아키타', 39.720, 140.103], ['야마가타', 38.240, 140.363],
  ['고리야마', 37.400, 140.360], ['후쿠시마', 37.750, 140.468], ['미토', 36.366, 140.471], ['쓰쿠바', 36.083, 140.077], ['우쓰노미야', 36.555, 139.883],
  ['닛코', 36.720, 139.698], ['나스', 37.020, 140.120], ['다카사키', 36.322, 139.003], ['마에바시', 36.389, 139.063], ['도쿄', 35.681, 139.767],
  ['사이타마', 35.861, 139.645], ['지바', 35.607, 140.106], ['나리타 공항', 35.772, 140.393], ['요코하마', 35.444, 139.638], ['하코네', 35.232, 139.107],
  ['니가타', 37.916, 139.036], ['도야마', 36.695, 137.211], ['가나자와', 36.561, 136.656], ['후쿠이', 36.065, 136.222], ['고후', 35.662, 138.568],
  ['가와구치코', 35.500, 138.760], ['가루이자와', 36.348, 138.597], ['나가노', 36.648, 138.194], ['마쓰모토', 36.238, 137.972], ['기후', 35.423, 136.761],
  ['다카야마', 36.146, 137.252], ['시즈오카', 34.976, 138.383], ['하마마쓰', 34.711, 137.726], ['고텐바', 35.309, 138.935], ['아타미', 35.096, 139.072],
  ['나고야', 35.170, 136.882], ['주부 공항', 34.858, 136.805], ['쓰', 34.730, 136.509], ['이세', 34.487, 136.709], ['욧카이치', 34.965, 136.625],
  ['오쓰', 35.018, 135.855], ['교토', 34.985, 135.759], ['오사카', 34.702, 135.496], ['간사이 공항', 34.432, 135.230], ['고베', 34.690, 135.196],
  ['히메지', 34.827, 134.690], ['나라', 34.685, 135.805], ['와카야마', 34.226, 135.167], ['시라하마', 33.678, 135.348], ['돗토리', 35.501, 134.235],
  ['요나고', 35.428, 133.331], ['마쓰에', 35.468, 133.049], ['이즈모', 35.367, 132.755], ['오카야마', 34.665, 133.918], ['구라시키', 34.585, 133.772],
  ['히로시마', 34.397, 132.475], ['후쿠야마', 34.486, 133.363], ['야마구치', 34.186, 131.471], ['시모노세키', 33.958, 130.941], ['도쿠시마', 34.074, 134.551],
  ['다카마쓰', 34.350, 134.047], ['마쓰야마', 33.840, 132.765], ['고치', 33.559, 133.531], ['후쿠오카', 33.590, 130.420], ['기타큐슈', 33.884, 130.875],
  ['구루메', 33.319, 130.508], ['사가', 33.264, 130.300], ['나가사키', 32.750, 129.878], ['사세보', 33.180, 129.715], ['구마모토', 32.803, 130.708],
  ['아소', 32.952, 131.121], ['오이타', 33.239, 131.609], ['벳푸', 33.285, 131.491], ['미야자키', 31.911, 131.424], ['가고시마', 31.584, 130.543],
  ['가고시마 공항', 31.803, 130.719], ['나하', 26.212, 127.679], ['나고(오키나와)', 26.592, 127.977], ['미야코지마', 24.805, 125.281], ['이시가키', 24.340, 124.156],
];
function nearest(lat, lng) {
  if (!(lat > 0 && lng > 0)) return null;
  let best = null;
  for (const [name, a, b] of CITIES) {
    const dy = (lat - a) * 111, dx = (lng - b) * 111 * Math.cos((lat * Math.PI) / 180);
    const d = Math.hypot(dx, dy);
    if (!best || d < best.d) best = { name, d };
  }
  const km = Math.round(best.d / 5) * 5;
  if (km > 100) return null; // 섬 등 주요 도시에서 너무 먼 곳은 표시하지 않음
  return km < 5 ? `${best.name} 시내` : `${best.name}에서 약 ${km}km`;
}

const norm = (s) => s.normalize('NFKC').replace(/\s*【.*?】\s*/g, ' ').trim();
const TAG = { 'アコーディア・ゴルフ': '아코디아 골프', 'アコーディア': '아코디아 골프', PGM: 'PGM', 'GRAND PGM': '그랜드 PGM', 'レッスン': '레슨', 'PAR 27': '파27', '南阿蘇コース': '미나미아소 코스' };

// 한국어 현 이름만 있는 지역('효고현', '효고', '兵庫県')에 대표 도시를 붙입니다. 이미 괄호가 있으면 그대로.
const PREF_BY_KO = new Map();
for (const [ja, [ko, city]] of Object.entries(PREF_KO)) { const v = `${ko} (${city})`; PREF_BY_KO.set(ko, v); PREF_BY_KO.set(ko.replace(/[현부도]$/, ''), v); PREF_BY_KO.set(ja, v); PREF_BY_KO.set(ja.replace(/[県府都道]$/, ''), v); }
// 출처마다 다른 한국어 표기(바이골프 '치바현' 등)도 같은 현으로 맞춥니다.
for (const [alt, ko] of [['치바현', '지바현'], ['치바', '지바현'], ['도쿄', '도쿄도'], ['오사카', '오사카부'], ['교토', '교토부'], ['훗카이도', '홋카이도'], ['홋카이도도', '홋카이도']]) if (PREF_BY_KO.has(ko)) PREF_BY_KO.set(alt, PREF_BY_KO.get(ko));
export function jpAreaWithCity(area = '') {
  const a = String(area).trim();
  if (!a || a.includes('(')) return a;
  const head = a.split(' > ')[0].replace(/^일본\s*>\s*/, '');
  return PREF_BY_KO.get(a) || PREF_BY_KO.get(head) || a;
}
// 사전에 정확히 없는 이름은 공백·가운뎃점·(旧…) 옛 이름 표기를 뺀 키로 한 번 더 찾습니다(자란·아코디아가 붙이는 표기 차이).
const loose = (s) => norm(s).replace(/[(（]旧[^)）]*[)）]/g, '').replace(/[\s・·]/g, '');
const NAMES_LOOSE = new Map();
for (const [k, v] of Object.entries(NAMES)) if (!NAMES_LOOSE.has(loose(k))) NAMES_LOOSE.set(loose(k), v);
export function localizeJP({ id, name = '', area = '', lat, lng }) {
  if (!(lat > 0) && COORDS[id]) [lat, lng] = COORDS[id];
  const base = norm(name);
  const ko = NAMES[base] || NAMES_LOOSE.get(loose(name));
  const tags = [...name.normalize('NFKC').matchAll(/【(.*?)】/g)].map((m) => TAG[m[1]] ?? m[1]).filter((t) => t !== '아코디아 골프' && t !== 'PGM' && t !== '그랜드 PGM');
  const p = PREF_KO[area];
  return {
    name: ko ? (tags.length ? `${ko} (${tags.join('·')})` : ko) : name,
    nameJa: base,
    nameEn: NAMES_EN[base] ? (tags.length ? `${NAMES_EN[base]} (${tags.map((t) => ({ '레슨': 'Lesson', '파27': 'Par 27', '미나미아소 코스': 'Minami-Aso Course' })[t] ?? t).join(' · ')})` : NAMES_EN[base]) : undefined,
    area: p ? `${p[0]} (${p[1]})` : area,
    near: nearest(lat, lng),
    ...(lat > 0 && lng > 0 ? { lat, lng } : {}),
  };
}

// 플랜 이름 번역: 자주 쓰는 표현 사전(scripts/jp-plan-gloss.json)으로 긴 표현부터 바꿉니다.
// 사전에 없는 고유명사 등은 일본어로 남습니다.
const PG = JSON.parse(readFileSync(new URL('./jp-plan-gloss.json', import.meta.url), 'utf8'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TERM_RX = new RegExp(Object.keys(PG.terms).sort((a, b) => b.length - a.length).map(esc).join('|'), 'g');
const SINGLE_RX = new RegExp(Object.keys(PG.single).map(esc).join('|'), 'g');
const UNIT = { 時台: '시대', 名様: '명', 名: '명', 人: '명', 組: '팀', 泊: '박', 周: '바퀴', 回: '회', ヶ月: '개월', か月: '개월', 月: '월', 日: '일', 年: '년', 時: '시', 分: '분', 歳: '세', 個: '개', 枚: '장', H: 'H', ホール: '홀', B: '인' };
export function translatePlan(p) {
  if (!p) return p;
  let s = p.normalize('NFKC').replace(/・/g, '·');
  s = s.replace(/(\d+)\s*(時台|名様|名|人|組|泊|周|回|ヶ月|か月|月|日|年|時|分|歳|個|枚|H|ホール|B(?![a-zA-Z]))/g, (_, n, u) => n + UNIT[u]);
  s = s.replace(TERM_RX, (m) => ` ${PG.terms[m]} `);
  s = s.replace(SINGLE_RX, (m) => PG.single[m]);
  s = s.replace(/(?<=[가-힣\s])[のでがはにをもとへや](?=[가-힣\s\d]|$)/g, ' ');
  s = s.replace(/[【≪《〔]/g, '[').replace(/[】≫》〕]/g, ']');
  s = s.replace(/[★☆◆◇■□●○♪彡※*]+/g, ' · ');
  s = s.replace(/(\d)\s+(인|명|팀|박|홀|엔)/g, '$1$2');
  s = s.replace(/\s+/g, ' ').replace(/\s*·\s*(·\s*)+/g, ' · ');
  s = s.replace(/\[\s+/g, '[').replace(/\s+\]/g, ']').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  return s.replace(/^[\s·/]+|[\s·/]+$/g, '');
}

// 취소 규정 요약: 원문에서 "N日前"과 그 뒤의 첫 금액을 찾아 한 줄로 만듭니다(못 찾으면 원문 확인 안내).
export function summarizeCancel(flag, text) {
  if (Number(flag) === 0) return '취소료 없음';
  if (!text) return Number(flag) === 1 ? '취소료 있음' : null;
  const t = text.normalize('NFKC');
  const m = t.match(/(\d+)\s*日前[^0-9]{0,40}?([\d,]{3,})\s*円/);
  if (m) {
    const per = /名様|1名|お一人|1人|一人/.test(t.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20)) ? '1인당 ' : '';
    return `취소료 있음: 플레이일 ${m[1]}일 전부터 ${per}${m[2]}엔`;
  }
  const d = t.match(/(\d+)\s*日前/);
  if (d) return `취소료 있음: 플레이일 ${d[1]}일 전부터 (금액은 원문 확인)`;
  if (/当日/.test(t)) return '취소료 있음: 당일 취소 시 (금액은 원문 확인)';
  return '취소료 있음 (원문 확인)';
}
export const IC_DIST = (s) => (s ? s.normalize('NFKC').replace(/以内/, ' 이내').replace(/以上/, ' 이상') : null);

// 플랜 이름의 연령 조건: 39歳以下, U35, アンダー39, 60歳以上, オーバー60, 20代, シニア, ジュニア 등
// 돌려주는 값: { amin, amax, ag } — ag 는 y(젊은층 할인) s(시니어) jr(학생·주니어) x(연령 조건 있음, 범위 불명)
export function ageOf(plan) {
  if (!plan) return null;
  const s = plan.normalize('NFKC');
  let amin, amax, m;
  if ((m = s.match(/(\d{1,2})\s*[歳才]?\s*(?:から|~|〜|-|ー)\s*(\d{1,2})\s*[歳才]/))) { amin = +m[1]; amax = +m[2]; }
  else if ((m = s.match(/((?:[1-8]0\s*[・,、]\s*)*[1-8]0)\s*代/))) { const d = m[1].split(/[・,、]/).map((x) => +x.trim()); amin = Math.min(...d); amax = Math.max(...d) + 9; }
  else {
    if ((m = s.match(/(\d{2})\s*[歳才]\s*以下/))) amax = +m[1];
    else if ((m = s.match(/(\d{2})\s*[歳才]\s*未満/))) amax = +m[1] - 1;
    else if ((m = s.match(/(?:\bU|アンダー)\s*-?\s*(\d{2})(?!\d)/))) amax = +m[1];
    if ((m = s.match(/(\d{2})\s*[歳才]\s*以上/))) amin = +m[1];
    else if ((m = s.match(/(?:\bO|オーバー)\s*-?\s*(\d{2})(?!\d)/))) amin = +m[1];
  }
  const jr = /ジュニア|小学生|中学生|高校生|学生/.test(s);
  if (amin == null && amax == null) {
    if (/シニア|シルバー|還暦|古希|喜寿/.test(s)) amin = 60;
    else if (/ヤング|若者/.test(s)) amax = 39;
  }
  if (amin == null && amax == null && !jr && !/年齢/.test(s)) return null;
  const ag = jr && amin == null && (amax == null || amax < 23) ? 'jr' : amin >= 50 ? 's' : amax != null && amax <= 50 ? 'y' : 'x';
  const r = { amin, amax, ag };
  if (/レディ|女性/.test(s)) r.aw = 1; // 여성은 나이와 관계없이 가능
  if (/同伴|いれば|1名以上|1人以上/.test(s)) r.a1 = 1; // 일행 중 1명만 해당하면 됨
  return r;
}

// 아코디아·자란 골프장을 같은 골프장의 라쿠텐 GORA 골프장에 붙이는 이름 맞추기(2026-12-11 보강).
// 1) 괄호·띄어쓰기·가운뎃점·'ザ・'·작은따옴표를 뺀 이름이 같으면 붙입니다(예: 'CYKAN Winners' = 'CYKAN Winner’s').
// 2) 앞에 리조트 이름이 붙은 이름은 앞 토막을 떼고 같은 현에서 딱 한 곳 맞으면 붙입니다
//    (자란 'カヌチャリゾート カヌチャゴルフコース' = GORA 'カヌチャゴルフコース'. 사용자 지적 2026-12-11: 같은 골프장이 카드 2장).
// 3) '[南阿蘇コース]トライアルゴルフ&リゾート'처럼 코스 이름이 [ ] 안에 앞에 붙은 이름은, 같은 현 GORA 중 이름이 같게 시작하고
//    원문(괄호 안 옛 이름 포함)에 그 코스 이름이 들어 있는 곳이 딱 한 곳일 때만 붙입니다('[阿蘇コース]'는 '南阿蘇'에 붙지 않아요).
// courses: Map(id → {nameJa, name, area}). 돌려주는 함수: (원문 이름, 현 이름) → 라쿠텐 GORA id 또는 null.
export function jpGoraMatcher(courses) {
  const jpNameKey = (s = '') => s.normalize('NFKC').replace(/【.*?】|\[.*?\]|[(（].*?[)）]/g, '').replace(/ザ・|THE\s/gi, '').replace(/[\s・·'’`]/g, '').toLowerCase();
  const prefOf = (a = '') => String(a).split(' (')[0].trim();
  const gora = new Map(), byPref = new Map(), seg = new Map();
  const put = (m, k, id) => m.set(k, m.has(k) && m.get(k) !== id ? null : id);
  // 떼고 남은 토막이 '東コース'처럼 코스 이름뿐이면 다른 골프장에 붙을 수 있어 골프장 이름(ゴルフ·カントリー·倶楽部 등)이 있을 때만 씁니다.
  const golfy = /ゴルフ|カントリー|カンツリー|倶楽部|クラブ|リンクス|golf|country/i;
  for (const [id, c] of courses) if (id.startsWith('jp-gora-')) {
    const raw = (c.nameJa || c.name || '').normalize('NFKC');
    gora.set(jpNameKey(raw), id);
    const p = prefOf(c.area);
    if (!byPref.has(p)) byPref.set(p, []);
    byPref.get(p).push({ id, key: jpNameKey(raw), raw });
    // GORA 쪽 이름에 리조트 이름이 앞에 붙은 경우도 같은 방식으로 찾게 뒤 토막도 넣어 둡니다.
    const parts = raw.replace(/[(（].*?[)）]/g, '').trim().split(/\s+/);
    for (let i = 1; i < parts.length; i++) if (golfy.test(parts.slice(i).join(''))) put(seg, `${p}|${jpNameKey(parts.slice(i).join(''))}`, id);
  }
  return (name = '', prefJa = '') => {
    // '[코스]이름' 꼴은 코스까지 맞아야 해서 아래 3)에서만 찾아요(괄호를 떼고 맞추면 다른 코스에 붙을 수 있어요).
    const br = name.normalize('NFKC').replace(/[(（].*?[)）]/g, '').trim().match(/^\[(.+?)\](.+)$/);
    if (br) {
      const exactBr = gora.get(jpNameKey(br[2] + br[1]));
      if (exactBr) return exactBr;
      const label = br[1].replace(/コース$/i, '');
      const p0 = prefOf(jpAreaWithCity(String(prefJa || '').trim()));
      // '阿蘇'가 '南阿蘇' 안에 들어 있는 경우처럼 더 긴 지명의 일부로 맞는 건 빼요(앞 글자가 한자·가나면 다른 이름).
      const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const has = (raw) => !!label && new RegExp(`(^|[^\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Hiragana}])${esc}`, 'u').test(raw);
      const hits = (byPref.get(p0) || []).filter((g) => g.key.startsWith(jpNameKey(br[2])) && has(g.raw));
      return hits.length === 1 ? hits[0].id : null;
    }
    const k = jpNameKey(name);
    const exact = gora.get(k);
    if (exact) return exact;
    const p = prefOf(jpAreaWithCity(String(prefJa || '').trim()));
    const pool = byPref.get(p) || [];
    const same = pool.filter((g) => g.key === k);
    if (same.length === 1) return same[0].id;
    const raw = name.normalize('NFKC').replace(/[(（].*?[)）]/g, '').trim();
    const parts = raw.replace(/\[.*?\]/g, '').trim().split(/\s+/);
    for (let i = 1; i < parts.length; i++) {
      const tail = parts.slice(i).join('');
      if (!golfy.test(tail)) continue;
      const tk = jpNameKey(tail);
      if (tk.length < 4) continue;
      const hits = pool.filter((g) => g.key === tk);
      if (hits.length === 1) return hits[0].id;
      const s2 = seg.get(`${p}|${tk}`);
      if (s2) return s2;
    }
    return null;
  };
}
