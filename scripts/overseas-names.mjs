// 해외(한국·일본 밖) 골프장 표시 이름을 정합니다(사용자 요청 2026-12-08).
// - 한국어 이름은 '소나무 골프'처럼 뜻을 옮기지 않고, 정식 영어 이름을 소리 나는 대로 적은 고유명사로 보여 줘요(예: 더 파인 골프 클럽).
// - 예약처마다 다른 영어 표기(The Pine Golf and Lodge / The Pine Golf Club)는 정식 이름 하나로 맞춰 같은 골프장을 한 카드로 묶습니다.
// 표는 collectors/geo/overseas-names.json. 표에 없는 새 골프장은 예약처 이름 그대로 두고, 빌드 로그에 추가할 이름을 남겨요.
import { readFile } from 'node:fs/promises';

const T = JSON.parse(await readFile(new URL('../collectors/geo/overseas-names.json', import.meta.url), 'utf8'));
export const ovKey = (cc, s = '') => `${cc}|${String(s).replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()}`;
const isOverseas = (cc) => cc && cc !== 'KR' && cc !== 'JP';

// courses: Map(id → 골프장). 표에 있는 곳은 name·nameEn 을 바꾸고, 없는 곳 목록을 돌려줍니다.
export function localizeOverseas(courses) {
  const missing = new Set();
  for (const [id, c] of courses) {
    if (!isOverseas(c.country)) continue;
    if (T.byId[id]) c.nameEn = T.byId[id];
    // 영어 이름만 오는 예약처는 name 이 곧 영어 이름이에요.
    const en = c.nameEn || (/^[\x20-\x7E\u00C0-\u024F\u1E00-\u1EFF°’]+$/.test(c.name || '') ? c.name : '');
    const hit = en ? T.names[ovKey(c.country, en)] : null;
    if (hit) {
      [c.nameEn, c.name] = hit;
      // 한 골프장의 여러 코스(Legend Danang - Nicklaus/Norman)는 골프장 카드 하나로 묶고, 코스는 가격 옆에만 적어요(사용자 요청 2026-12-10).
      const sp = splitCourse(c.country, hit);
      if (sp) { [c.nameEn, c.name] = sp.base; c.crs = sp.course; }
      continue;
    }
    missing.add(`${c.country} ${c.nameEn || c.name}`);
  }
  return [...missing];
}

// 'X - Y Course' → 골프장 X 와 코스 이름. 한국어는 표에 X 가 따로 있으면 그 이름을 쓰고, 없으면 코스 낱말 수만큼 뒤에서 떼어 내요.
// 장소가 다른 같은 브랜드(다마이 인다 BSD·PIK)는 다른 골프장이라 묶지 않아요.
const NOT_SAME_CLUB = new Set(['Damai Indah Golf']);
const BASE = new Map();
for (const [k, v] of Object.entries(T.names)) if (!/ - /.test(v[0])) BASE.set(`${k.split('|')[0]}|${v[0]}`, v);
function splitCourse(cc, [en, ko]) {
  const m = en.match(/^(.+?) - (.+)$/);
  if (!m || NOT_SAME_CLUB.has(m[1])) return null;
  const paren = (ko.match(/\s*(\([^)]*\))\s*$/) || [])[1] || '';
  const body = ko.replace(/\s*\([^)]*\)\s*$/, '').trim().split(/\s+/);
  const n = m[2].replace(/\s*\([^)]*\)\s*/g, ' ').trim().split(/\s+/).length; // 'Course 1 (Blackstone)'처럼 괄호는 한국어도 끝 괄호로 떼어 내므로 낱말 수에서 빼요
  if (body.length <= n) return null;
  const base = BASE.get(`${cc}|${m[1]}`);
  const baseKo = base ? base[1] : body.slice(0, -n).join(' ');
  const course = body.slice(-n).join(' ') + (paren && !(base && base[1].includes(paren)) ? ` ${paren}` : '');
  return { base: [m[1], baseKo], course };
}

// 한 골프장 안 코스 이름(offer.sub, 예: '마운틴 코스')의 영어 이름 표. 외국어 화면이 한국어 대신 씁니다.
export function overseasCourseEn(courses) {
  const all = new Map();
  for (const [k, hit] of Object.entries(T.names)) {
    const sp = splitCourse(k.split('|')[0], hit);
    if (sp) all.set(sp.course, hit[0].slice(hit[0].indexOf(' - ') + 3));
    all.set(hit[1], hit[0]);
  }
  const out = {};
  for (const c of courses) if (c.country !== 'KR' && c.country !== 'JP') for (const o of c.offers) if (o.sub && all.has(o.sub)) out[o.sub] = all.get(o.sub);
  return out;
}
