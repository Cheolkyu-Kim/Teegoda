// 골프딕·골프T 공개 골프장 페이지에서 홀 수 관련 값을 한 번 읽어 로그로만 남깁니다(저장 없음).
import { readFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url);
const gd = JSON.parse(readFileSync(new URL('gd-slugs.json', dir)));
const gt = JSON.parse(readFileSync(new URL('gt-ids.json', dir)));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const holeBits = (s) => [...new Set([...s.matchAll(/"[A-Za-z_]*[Hh]ole[A-Za-z_]*":\s*(?:"[^"]{0,40}"|[\d.]+|true|false|null|\[[^\]]{0,60}\])/g)].map((m) => m[0]))].slice(0, 10);
const textBits = (s) => [...new Set([...s.matchAll(/(?:\d{1,2}\s*(?:holes?|Holes?|HOLES?|홀|หลุม))/g)].map((m) => m[0].replace(/\s+/g, ' ')))].slice(0, 10);
let first = true;
for (const slug of gd) {
  try {
    await sleep(800);
    const h = (await (await fetch(`https://golfdigg.com/en/courses/${slug}`, { headers: H })).text()).replace(/\\"/g, '"');
    const m = h.match(/\{"course":\{"id":"([0-9a-f]{24})"/);
    const id = m?.[1];
    let slot = '';
    if (id) {
      await sleep(800);
      const d = new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10);
      const j = await (await fetch(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=${id}&date=${d}`, { headers: H })).text();
      if (first) { console.log('SLOT SAMPLE', j.slice(0, 2500)); first = false; }
      slot = holeBits(j).join(' ; ');
    }
    console.log(`GD|${slug}|page:${holeBits(h).join(' ; ')}|text:${textBits(h.replace(/<[^>]+>/g, ' ')).join(',')}|slot:${slot}`);
  } catch (e) { console.log(`GD|${slug}|ERR ${e.message}`); }
}
for (const id of gt) {
  try {
    await sleep(800);
    const h = await (await fetch(`https://golft.co.kr/th/course/${id}`, { headers: H })).text();
    console.log(`GT|${id}|page:${holeBits(h).join(' ; ')}|text:${textBits(h.replace(/<[^>]+>/g, ' ')).join(',')}`);
  } catch (e) { console.log(`GT|${id}|ERR ${e.message}`); }
}
