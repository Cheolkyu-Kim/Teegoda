// 동남아(골프딕)만 다시 받았을 때, 이미 올라가 있는 사이트 데이터에 동남아 골프장만 바꿔 끼웁니다.
// 사용법: node scripts/merge-sea.mjs <현재 site 폴더> <동남아만 새로 만든 site 폴더>
// - 날짜 파일마다 id 가 sea- 로 시작하는 골프장을 빼고 새로 만든 것을 넣습니다. 다른 나라 데이터는 그대로입니다.
// - 환율(fx)의 thbKrw·vndKrw 와 index.html 도 새것으로 바꿉니다.
import { readFile, writeFile, copyFile } from 'node:fs/promises';

const [cur, sea] = process.argv.slice(2);
if (!cur || !sea) { console.error('사용법: node scripts/merge-sea.mjs <현재 site> <동남아 site>'); process.exit(1); }
const idx = JSON.parse(await readFile(`${cur}/days/index.json`, 'utf8'));
const seaIdx = JSON.parse(await readFile(`${sea}/days/index.json`, 'utf8'));
for (const day of idx.days) {
  const f = `${cur}/days/real-${day.date}.json`;
  const d = JSON.parse(await readFile(f, 'utf8'));
  let n = { courses: [] };
  try { n = JSON.parse(await readFile(`${sea}/days/real-${day.date}.json`, 'utf8')); } catch { console.log(`${day.date}: 새 동남아 데이터 없음, 그대로 둠`); continue; }
  const before = d.courses.filter((c) => c.id.startsWith('sea-')).length;
  d.courses = d.courses.filter((c) => !c.id.startsWith('sea-')).concat(n.courses.filter((c) => c.id.startsWith('sea-')));
  if (n.fx) d.fx = { ...d.fx, ...(n.fx.thbKrw ? { thbKrw: n.fx.thbKrw } : {}), ...(n.fx.vndKrw ? { vndKrw: n.fx.vndKrw } : {}) };
  await writeFile(f, JSON.stringify(d));
  const s = seaIdx.days.find((x) => x.date === day.date);
  if (s) day.sites = [...new Set([...day.sites.filter((x) => x !== '골프딕' && x !== '바이골프' && x !== '라쿠텐 GORA 해외'), ...s.sites])];
  console.log(`${day.date}: 동남아 ${before}곳 → ${d.courses.filter((c) => c.id.startsWith('sea-')).length}곳`);
}
await writeFile(`${cur}/days/index.json`, JSON.stringify(idx));
await copyFile(`${sea}/index.html`, `${cur}/index.html`);
