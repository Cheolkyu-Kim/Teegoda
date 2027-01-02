// 항공사 공식 무료 위탁 수하물 안내 확인. robots.txt 에서 막힌 경로는 열지 않아요.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const U = [
 ['OZ', 'https://flyasiana.com/C/KR/KO/contents/free-baggage'],
 ['LJ', 'https://www.jinair.com/ready/baggage/checked'], ['LJ', 'https://www.jinair.com/service/fare/international'],
 ['TW', 'https://www.twayair.com/app/serviceInfo/contents/1148'], ['TW', 'https://www.twayair.com/app/serviceInfo/contents/1182'],
 ['BX', 'https://www.airbusan.com/content/common/service/baggage/checked'], ['RS', 'https://flyairseoul.com/CW/ko/baggage.do'],
 ['ZE', 'https://www.eastarjet.com/newstar/PGWHC00001'], ['YP', 'https://www.airpremia.com/kr/ko/travel-info/baggage/checked'],
 ['VN', 'https://www.vietnamairlines.com/kr/ko/travel-information/baggage/checked-baggage'],
 ['VJ', 'https://www.vietjetair.com/ko/pages/luggage-information-1578983893780'],
 ['TG', 'https://www.thaiairways.com/ko-kr/before-you-fly/baggage/checked-baggage/'],
 ['PR', 'https://www.philippineairlines.com/en/baggage/checkedbaggage'], ['5J', 'https://www.cebupacificair.com/en-PH/pages/plan-trip/baggage-info'],
 ['MU', 'https://www.ceair.com/ko/kr/qxkx/xlgd/'], ['CZ', 'https://www.csair.com/kr/ko/tourguide/luggage_service/carry_luggage/'],
 ['MF', 'https://www.xiamenair.com/ko-kr/baggage'], ['RF', 'https://www.aerok.com/service/baggage'], ['WE', 'https://www.parataair.com/ko/service/baggage'],
 ['KE', 'https://www.koreanair.com/kr/ko/airport/baggage/checked-baggage/free-baggage'],
];
const robots = {};
async function allowed(u) { const o = new URL(u); if (!(o.origin in robots)) { try { robots[o.origin] = await (await fetch(o.origin + '/robots.txt')).text(); } catch { robots[o.origin] = ''; } }
  let on = false; const dis = []; for (const l of robots[o.origin].split(/\r?\n/)) { const m = l.match(/^\s*user-agent:\s*(.*)$/i); if (m) { on = m[1].trim() === '*'; continue; } const d = l.match(/^\s*disallow:\s*(\S*)/i); if (on && d && d[1]) dis.push(d[1]); }
  return !dis.some((d) => { const re = new RegExp('^' + d.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')); return re.test(o.pathname + o.search); }); }
const br = await chromium.launch(); const pg = await br.newPage({ locale: 'ko-KR' });
for (const [a, u] of U) {
  if (!(await allowed(u))) { console.log('BAG ' + a + ' ROBOTS-BLOCKED ' + u); continue; }
  try { const r = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(5000); const t = await pg.evaluate(() => document.body.innerText);
    const hits = [...t.matchAll(/.{0,120}\d{2}\s?(kg|KG|킬로).{0,120}/g)].map((m) => m[0].replace(/\s+/g, ' ')).slice(0, 12);
    console.log('BAG ' + a + ' ' + (r && r.status()) + ' ' + pg.url().slice(0, 120) + ' len ' + t.length + ' ' + JSON.stringify(hits)); } catch (e) { console.log('BAG ' + a + ' ERR ' + e.message.slice(0, 100)); } }
await br.close();
