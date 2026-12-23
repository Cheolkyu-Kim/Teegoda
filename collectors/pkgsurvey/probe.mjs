// 골프 패키지 판매처 점검(로그만, 1회): robots.txt 규칙, 첫 화면에서 '골프' 메뉴 → 목록 화면의 상품·가격 노출 여부.
// 로그인·캡차·차단 우회 없음. 각 사이트 한 번씩만 열어요.
import { execSync } from 'node:child_process';
const SITES = [
  ['하나투어', 'https://www.hanatour.com/'], ['모두투어', 'https://www.modetour.com/'], ['노랑풍선', 'https://www.ybtour.co.kr/'],
  ['참좋은여행', 'https://www.verygoodtour.com/'], ['인터파크투어(NOL)', 'https://travel.interpark.com/'], ['교원투어', 'https://www.kyowontour.com/'],
  ['롯데관광', 'https://www.lottetour.com/'], ['한진관광', 'https://www.kaltour.com/'], ['온라인투어', 'https://www.onlinetour.co.kr/'],
  ['골프투어로', 'https://www.golftouro.com/'], ['엑스골프', 'https://www.xgolf.com/'], ['마이리얼트립', 'https://www.myrealtrip.com/'],
  ['트립스토어', 'https://www.tripstore.kr/'], ['몽키트래블', 'https://thai.monkeytravel.com/'], ['여행박사', 'https://www.tourbaksa.com/'],
  ['KRT', 'https://www.krt.co.kr/'], ['자유투어', 'https://www.freetour.co.kr/'],
];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
function robotsRules(txt) {
  const out = []; let on = false;
  for (const raw of txt.split(/\r?\n/)) { const l = raw.replace(/#.*/, '').trim(); if (!l) continue;
    const [k, ...v] = l.split(':'); const val = v.join(':').trim(); const key = k.toLowerCase();
    if (key === 'user-agent') on = val === '*'; else if (on && (key === 'disallow' || key === 'allow')) out.push(`${key[0].toUpperCase()}:${val}`); }
  return out;
}
const rob = {};
for (const [n, u] of SITES) {
  try { const r = await fetch(new URL('/robots.txt', u), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15e3) }); const t = r.ok ? await r.text() : '';
    rob[n] = r.ok ? robotsRules(t) : [`(robots ${r.status})`]; } catch (e) { rob[n] = [`(robots 오류 ${e.message.slice(0, 40)})`]; }
}
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
for (const [n, u] of SITES) {
  const pg = await ctx.newPage();
  let line = `\n##### ${n} ${u}\nrobots(*): ${rob[n].slice(0, 25).join(' ') || '(규칙 없음)'}`;
  try {
    const r = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(5000);
    line += `\n첫 화면 ${r?.status()} ${pg.url().slice(0, 80)}`;
    const links = await pg.$$eval('a', (as) => as.map((a) => [a.innerText.trim().replace(/\s+/g, ' '), a.href]).filter(([t, h]) => /골프/.test(t) && /^https?:/.test(h)).slice(0, 8));
    line += `\n골프 링크: ${links.map(([t, h]) => `${t.slice(0, 20)}→${h.slice(0, 110)}`).join(' | ') || '없음'}`;
    if (links.length) {
      const pick = links.find(([t]) => /^(해외)?\s*골프/.test(t)) || links[0];
      await pg.goto(pick[1], { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(7000);
      await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(2000);
      const t = await pg.evaluate(() => document.body.innerText);
      const prices = [...t.matchAll(/(\d{1,3}(?:,\d{3}){1,2})\s*원/g)].map((m) => m[1]).filter((p) => +p.replace(/,/g, '') >= 300000);
      const titles = t.split('\n').map((s) => s.trim()).filter((s) => /골프/.test(s) && /(\d박|\d일|라운드|홀)/.test(s) && s.length < 80).slice(0, 5);
      line += `\n목록 ${pg.url().slice(0, 110)}\n  30만원 이상 가격 ${prices.length}개 (${prices.slice(0, 5).join(', ')}) · 로그인/캡차 문구 ${/로그인이 필요|captcha|보안문자|로봇이 아닙니다/i.test(t)}\n  상품명 예: ${titles.join(' / ') || '없음'}`;
    }
  } catch (e) { line += `\n오류 ${e.message.slice(0, 100)}`; }
  console.log(line);
  await pg.close();
}
await b.close();
