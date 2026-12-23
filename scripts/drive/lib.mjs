import { readFile, readdir } from 'node:fs/promises';
export const km = (a, b) => { const d = Math.PI / 180, h = Math.sin(((b[0] - a[0]) * d) / 2) ** 2 + Math.cos(a[0] * d) * Math.cos(b[0] * d) * Math.sin(((b[1] - a[1]) * d) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
// 사이트 날짜 파일들에서 골프장을 모읍니다. 같은 골프장이 날짜마다 묶인 예약처가 달라 id('a+b')를 조각(parts)으로 나눠 겹치면 하나로 봅니다.
export async function loadCourses(dir) {
  const by = new Map(), out = new Set();
  for (const f of (await readdir(dir)).filter((x) => /^real-\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort()) for (const c of JSON.parse(await readFile(`${dir}/${f}`, 'utf8')).courses) {
    if (/비공개/.test(c.name)) continue;
    const ps = c.id.split('+'); let e = ps.map((p) => by.get(p)).find(Boolean);
    if (!e) { e = { country: c.country, name: c.name, nameEn: c.nameEn, nameJa: c.nameJa, area: c.area || '', sub: c.sub || '', parts: [] }; out.add(e); }
    e.ll ??= c.ll; e.sub ||= c.sub || ''; e.nameEn ||= c.nameEn; e.nameJa ||= c.nameJa;
    for (const p of ps) if (!by.has(p)) { by.set(p, e); e.parts.push(p); }
  }
  return [...out];
}
// 주소를 자세한 것부터 덜 자세한 것까지 몇 가지로 만듭니다.
export function addressQueries(cc, raw) {
  let a = String(raw).normalize('NFKC').replace(/\s+/g, ' ').trim(); const out = [];
  const push = (s) => { s = s.replace(/[\s,.·-]+$/, '').trim(); if (s.length >= 2 && !out.includes(s)) out.push(s); };
  if (cc === 'JP') {
    a = a.replace(/^日本/, '').replace(/宫/g, '宮').replace(/〒?\s*\d{3}-?\d{4}/, '').replace(/\s+/g, '').replace(/\(.*?\)/g, '');
    const s = a.replace(/[0-9０-９一二三四五六七八九十]+(番|丁目|-).*$/, '').replace(/[0-9].*$/, '').replace(/大?字/g, '');
    push(s); const m = s.match(/^(.{2,3}?[都道府県])?(.*?[市郡].*?[区町村]|.*?[市区町村])/); if (m) push(m[0]); return out;
  }
  if (['CN', 'TW'].includes(cc) && /[\u4e00-\u9fff]/.test(a)) {
    a = a.replace(/^(中国|台湾|台灣)[,，]?/, '').replace(/香港特别行政区/, '香港')
      .replace(/^台([南中]|北)[县縣]/, (_, x) => (x === '北' ? '新北市' : `台${x}市`)).replace(/^(高雄|桃园|桃園)[县縣]/, '$1市') // 대만: 시로 바뀐 옛 현 이름
     .replace(/[\s,，]+/g, '').replace(/\d+鄰|\d+邻/g, '');
    push(a.replace(/[\d１-９一]+(号|號|邻|鄰|米).*$/, ''));
    for (const re of [/^.*?(镇|鎮|乡|鄉|郷|街道)/, /^.*?[市盟州].*?[区區县縣市]/, /^.*?[市区區县縣]/]) { const m = a.match(re); if (m) push(m[0]); }
    return out;
  }
  // 영어식 주소: 앞(번지·길)부터 쉼표 단위로 떼어 냅니다. 쉼표가 없으면 앞 낱말부터.
  a = a.replace(/[，、]/g, ',').replace(/泰国|英国$/g, '');
  push(a);
  let parts = a.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) { const w = a.split(/[\s,]+/); for (const n of [4, 3, 2]) if (w.length > n) push(w.slice(-n).join(' ')); return out.slice(0, 4); }
  while (parts.length > 2 && out.length < 5) { parts = parts.slice(1); push(parts.join(', ')); }
  return out;
}


// drive.json 의 시간을 골프장 카드에 붙일 값으로 바꿉니다: [[도심, 분], …] (가까운 순).
// 위치를 얼마나 정확히 아는지에 맞춰 반올림해요: 골프장 자리 5분, 동네 10분, 구·군 중심 30분 단위.
export function driveOf(table, id) {
  const hits = String(id).split('+').map((k) => table[k]).filter(Boolean);
  if (!hits.length) return null;
  const v = hits.sort((a, b) => 'xtc'.indexOf(a[0]) - 'xtc'.indexOf(b[0]))[0], step = { x: 5, t: 10, c: 30 }[v[0]] || 30;
  return v.slice(1).map(([h, m]) => [h, Math.max(step, Math.round(m / step) * step)]).sort((a, b) => a[1] - b[1]);
}

// 위치를 주소로 찾은 곳(t·c)이 같은 지역·시·군 골프장들의 가운데에서 너무 멀면 엉뚱한 곳이 잡힌 것으로 보고 뺍니다.
// 시·군까지 아는 묶음은 70km, 지역만 아는 묶음은 200km. 호주·미국은 주가 넓어 보지 않아요. list: [{ key, p: [위도, 경도, 정밀도] }]
export function outliers(list) {
  const g = new Map(), bad = [], med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  for (const x of list) if (!/^(AU|US)/.test(x.key)) g.set(x.key, [...(g.get(x.key) || []), x]);
  for (const [k, l] of g) { if (l.length < 3) continue; const m = [med(l.map((x) => x.p[0])), med(l.map((x) => x.p[1]))]; for (const x of l) if (x.p[2] !== 'x' && km(m, x.p) > (k.endsWith('|') ? 200 : 70)) bad.push(x); }
  return bad;
}
