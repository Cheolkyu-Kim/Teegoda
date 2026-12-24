// 골프T 페이지 데이터의 course_holes 값과, 골프딕 9홀 코스 2곳의 홀 관련 문장을 로그로만 남깁니다(저장 없음).
import { readFileSync } from 'node:fs';
const gt = JSON.parse(readFileSync(new URL('gt-ids.json', import.meta.url)));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const slug of ['kirinara-golf-course', 'pha-sing-air-force-golf-course', 'crystal-bay-golf-club']) {
  await sleep(800);
  for (const lang of ['en', 'ko']) {
    const h = (await (await fetch(`https://golfdigg.com/${lang}/courses/${slug}`, { headers: H })).text()).replace(/\\"/g, '"');
    const t = h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const ctx = [...t.matchAll(/.{0,80}(?:\d+\s*holes?|\d+\s*홀|หลุม|nine|9H|18H).{0,80}/gi)].map((m) => m[0]).slice(0, 8);
    const js = [...h.matchAll(/"(?:holes|par|courseType|hole[A-Za-z]*)":"?[^",}]{0,30}/g)].map((m) => m[0]).slice(0, 10);
    console.log(`GD|${slug}|${lang}|${js.join(' ; ')}\n  ${ctx.join('\n  ')}`);
  }
}
for (const id of gt) {
  await sleep(700);
  const h = await (await fetch(`https://golft.co.kr/th/course/${id}`, { headers: H })).text();
  const raw = (h.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  if (!raw) { console.log(`GT|${id}|no data`); continue; }
  const a = JSON.parse(raw);
  const o = a.find((x) => x && typeof x === 'object' && !Array.isArray(x) && 'name_kr' in x && 'min_price' in x);
  const v = (k) => (o && k in o ? a[o[k]] : undefined);
  const keys = o ? Object.keys(o).filter((k) => /hole|par|course/i.test(k)) : [];
  console.log(`GT|${id}|${v('name_en')}|${keys.map((k) => `${k}=${JSON.stringify(v(k))}`.slice(0, 80)).join(' ; ')}`);
}
