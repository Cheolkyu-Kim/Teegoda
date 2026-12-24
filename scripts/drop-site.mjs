// 이미 올라간 사이트 데이터(site/days)에서 특정 예약처의 가격을 모두 뺍니다.
// 사용법: node scripts/drop-site.mjs <site 폴더> <예약처 이름> [예약처 이름 ...]
// - 그 예약처 가격만 있던 골프장은 통째로 빠지고, 다른 예약처 가격이 있으면 남은 가격으로 최저가·개수를 다시 셉니다.
import { readFile, writeFile } from 'node:fs/promises';

const [dir, ...names] = process.argv.slice(2);
if (!dir || !names.length) { console.error('사용법: node scripts/drop-site.mjs <site 폴더> <예약처 이름> ...'); process.exit(1); }
// "골프락" 하나로 "골프락 양도"·"골프락 조인"처럼 같은 회사의 다른 상품 이름까지 함께 뺍니다(입력이 공백으로 나뉘기 때문).
const names0 = new Set(names);
const drop = { has: (s) => !!s && (names0.has(s) || [...names0].some((n) => s.startsWith(`${n} `))) };
const idx = JSON.parse(await readFile(`${dir}/days/index.json`, 'utf8'));
for (const day of idx.days) {
  const f = `${dir}/days/real-${day.date}.json`;
  let d;
  try { d = JSON.parse(await readFile(f, 'utf8')); } catch { continue; }
  let off = 0;
  const before = d.courses.length;
  d.courses = d.courses.flatMap((c) => {
    const offers = c.offers.filter((o) => !drop.has(o.site));
    const gone = c.offers.length - offers.length;
    if (!gone) return [c];
    off += gone;
    if (!offers.length) return [];
    // 통화가 섞여 있어 숫자 그대로가 아니라 원화로 가장 싼 가격을 최저가로(환율 모르는 통화는 뒤로). 숙박객 전용·9홀은 빼요(embed-data 와 같은 규칙).
    const fxk = (d.fx && d.fx.krw) || {}, kOf = (o) => (!o.cur || o.cur === 'KRW' ? o.price : fxk[o.cur] ? o.price * fxk[o.cur] : 1e15);
    const pool = [offers.filter((o) => o.price > 0 && !o.guest && !o.fu && !o.h9 && !o.dk && !o.hu), offers.filter((o) => o.price > 0)].find((a) => a.length) || [];
    const mo = pool.reduce((a, o) => (a && kOf(a) <= kOf(o) ? a : o), null);
    return [{ ...c, offers, minPrice: mo ? mo.price : null, ...(mo ? { minCur: mo.cur || 'KRW' } : {}), offerCount: Math.max(0, (c.offerCount ?? offers.length) - gone), ...(c.sources ? { sources: c.sources.filter((s) => !drop.has(s)) } : {}) }];
  });
  await writeFile(f, JSON.stringify(d));
  day.sites = (day.sites || []).filter((s) => !drop.has(s));
  console.log(`${day.date}: 가격 ${off}건 삭제, 골프장 ${before} → ${d.courses.length}곳`);
}
await writeFile(`${dir}/days/index.json`, JSON.stringify(idx));
