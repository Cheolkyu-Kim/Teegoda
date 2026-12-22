// 대한민국 골프장 이름을 영어·일본어·중국어 화면에 맞게 바꾸는 표(collectors/geo/kr-names-i18n.json)를 읽습니다.
// 화면(prototype/addons/i18n/i18n.js)은 krNamesI18n() 이 만든 window.TG_KR 만 봅니다.
import { readFileSync } from 'node:fs';
const T = JSON.parse(readFileSync(new URL('../collectors/geo/kr-names-i18n.json', import.meta.url), 'utf8'));
// 예약처마다 다른 끝말·띄어쓰기를 떼고 맞춥니다: '가야 컨트리클럽' = '가야CC'
export const stem = (s = '') => s.replace(/\s+/g, '').toLowerCase()
  .replace(/(컨트리클럽|골프클럽|골프리클럽|골프장|골프앤리조트|골프&리조트|골프리조트|리조트|클럽|cc|gc)$/, '');
const EXACT = new Map(Object.entries(T.names));
const STEM = new Map();
for (const [k, v] of EXACT) if (!STEM.has(stem(k))) STEM.set(stem(k), v);
const NINE = /\s*(퍼블릭)?\s*\(9홀\)$/;
// 이름 → [영어, 일본어, 중국어]. 표에 없으면 null
export function krName(name) {
  const hit = EXACT.get(name) || STEM.get(stem(name));
  if (hit) return [hit[0], hit[1], hit[2] || hit[0]];
  const m = NINE.exec(name);
  if (!m) return null;
  const b = krName(name.slice(0, m.index));
  if (!b) return null;
  const pub = m[1] ? [' Public', ' パブリック', ' Public'] : ['', '', ''];
  return [`${b[0]}${pub[0]} (9 holes)`, `${b[1]}${pub[1]}（9ホール）`, `${b[2]}${pub[2]}（9洞）`];
}
export function krNamesI18n(courses) {
  const names = {}, missing = new Set();
  for (const c of courses) {
    if (c.country !== 'KR' || names[c.name]) continue;
    const v = krName(c.name);
    if (v) names[c.name] = v; else if (/[가-힣]/.test(c.name)) missing.add(c.name);
  }
  return { data: { names, cityZh: T.cityZh }, missing: [...missing].sort() };
}
