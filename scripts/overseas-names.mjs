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
    if (hit) { [c.nameEn, c.name] = hit; continue; }
    missing.add(`${c.country} ${c.nameEn || c.name}`);
  }
  return [...missing];
}
