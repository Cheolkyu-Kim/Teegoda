// 골프장 공식 홈페이지 조사: 로그인 없이 티타임이 보이는지, robots.txt가 막는지, 어떤 예약 시스템을 쓰는지 봅니다.
// 읽기만 합니다(예약·로그인·폼 제출 없음). 사이트마다 몇 쪽만, 느린 간격으로 엽니다.
// 입력: data/doubleeagle-courses-*.json (더블이글이 공개한 골프장 공식 주소)
// 사용법: node collectors/official/survey.mjs data/doubleeagle-courses.json [--max 400] [--shard 0/2]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const [, , input, ...rest] = process.argv;
const args = Object.fromEntries(rest.reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const max = Number(args.max ?? 1000);
const [si, sn] = (args.shard ?? '0/1').split('/').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const courses = JSON.parse(await readFile(input, 'utf8'));
const seen = new Set();
const targets = courses
  .map((c) => ({ name: c.courseName, region: c.region, url: c.website || c.mobileWebsite }))
  .filter((c) => c.url && /^https?:/.test(c.url))
  .filter((c) => { const h = new URL(c.url).hostname.replace(/^www\./, ''); if (seen.has(h)) return false; seen.add(h); return true; })
  .filter((_, i) => i % sn === si)
  .slice(0, max);

// 예약 시스템 흔적(스크립트·링크·iframe 주소에 나오는 도메인/경로)
const ENGINES = [
  ['golfzon', /golfzon/i], ['teeup', /teeup|tee-up/i], ['gimsoft', /gimsoft|gim\.co\.kr/i], ['egolf', /e-?golf/i],
  ['smartix', /smartix/i], ['kakao', /kakao.*golf|golf\.kakao/i], ['xgolf', /xgolf/i], ['ezgolf', /ezgolf/i],
  ['booking_asp', /reserv\w*\.asp|booking\w*\.asp/i], ['booking_php', /reserv\w*\.php|booking\w*\.php/i], ['booking_jsp', /reserv\w*\.(jsp|do)|booking\w*\.(jsp|do)/i],
];

const robotsCache = new Map();
async function robots(origin) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  let dis = [];
  try {
    const r = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(10000) });
    if (r.ok) {
      let applies = false;
      for (const line of (await r.text()).split(/\r?\n/)) {
        const [k, ...v] = line.split(':'); const val = v.join(':').trim();
        if (/^user-agent$/i.test(k.trim())) applies = val === '*';
        else if (applies && /^disallow$/i.test(k.trim()) && val) dis.push(val);
      }
    }
  } catch {}
  robotsCache.set(origin, dis);
  return dis;
}
const blocked = (dis, path) => dis.some((d) => d === '/' || path.startsWith(d.replace(/\*.*$/, '')));

const browser = await chromium.launch();
const out = [];
for (const [i, t] of targets.entries()) {
  const page = await browser.newPage({ locale: 'ko-KR' });
  const r = { name: t.name, region: t.region, url: t.url };
  const urls = new Set();
  page.on('request', (q) => urls.add(q.url()));
  try {
    const origin = new URL(t.url).origin;
    const dis = await robots(origin);
    r.robotsAll = blocked(dis, '/');
    if (r.robotsAll) { r.result = 'robots 전체 금지'; throw 0; }
    const res = await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    r.status = res?.status();
    if (r.status >= 400) { r.result = `HTTP ${r.status}`; throw 0; }
    await sleep(2500);
    const credit = async () => (await page.evaluate(() => {
      const g = document.querySelector('meta[name=generator]')?.content || '';
      const t = (document.body?.innerText || '').split(/\n/).filter((l) => /copyright|ⓒ|©|powered|designed|제작|개발|호스팅|hosting/i.test(l)).slice(-3).join(' | ');
      return [g, t].filter(Boolean).join(' | ').replace(/\s+/g, ' ').slice(0, 300);
    }).catch(() => ''));
    r.creditHome = await credit();
    // 예약 링크 찾기
    const links = await page.$$eval('a[href]', (as) => as.map((a) => ({ t: (a.innerText || a.title || '').replace(/\s+/g, ' ').trim().slice(0, 20), h: a.href })));
    const cand = links.filter((l) => /예약|부킹|티타임|reserv|booking|tee/i.test(l.t + ' ' + l.h) && /^https?:/.test(l.h) && !/javascript|tel:|mailto/i.test(l.h));
    r.links = cand.slice(0, 4).map((l) => l.h);
    let target = cand.find((l) => /실시간|티타임|예약/.test(l.t)) || cand[0];
    if (target) {
      const p = new URL(target.h);
      if (p.origin === origin && blocked(dis, p.pathname)) { r.result = 'robots가 예약 화면 금지'; r.resv = target.h; throw 0; }
      await sleep(2000);
      await page.goto(target.h, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
      await sleep(3000);
      r.resv = page.url();
    }
    const html = await page.content();
    const all = [...urls, page.url(), html.slice(0, 200000)].join(' ');
    r.creditResv = await credit();
    const own = new URL(t.url).hostname.replace(/^www\./, '');
    r.hosts = [...new Set([...urls].map((u) => { try { return new URL(u).hostname; } catch { return ''; } }))]
      .filter((h) => h && !h.endsWith(own) && !/google|gstatic|googleapis|facebook|naver\.(com|net)|daum|kakao\.com|kakaocdn|jquery|cloudflare|jsdelivr|unpkg|fonts|youtube|ytimg|doubleclick|instagram|twitter|bootstrapcdn|fontawesome|cdnjs|criteo|channel\.io|wcs\.naver/.test(h))
      .slice(0, 15);
    r.engines = ENGINES.filter(([, re]) => re.test(all)).map(([n]) => n);
    r.login = !!(await page.$('input[type=password]')) || /로그인\s*후\s*(이용|예약)|회원만|login/i.test(page.url());
    const text = await page.innerText('body').catch(() => '');
    r.times = (text.match(/\b(0[5-9]|1\d):[0-5]\d\b/g) || []).length;
    r.won = (text.match(/[\d,]{5,}\s*원/g) || []).length;
    r.calendar = /달력|calendar|예약가능|예약 가능/i.test(text);
    r.result = r.login && r.times < 3 ? '로그인 필요' : r.times >= 5 ? '티타임 공개' : target ? '예약 화면 있음(티타임 미확인)' : '예약 링크 없음';
  } catch (e) {
    if (e !== 0) r.result = r.result || `오류: ${String(e.message || e).slice(0, 60)}`;
  }
  out.push(r);
  console.log(`${i + 1}/${targets.length} ${r.name} · ${r.result}${r.engines?.length ? ' · ' + r.engines.join(',') : ''}${r.times ? ' · 시각 ' + r.times : ''}`);
  await page.close();
  await sleep(1500);
}
await browser.close();
await mkdir('data', { recursive: true });
await writeFile(`data/official-survey-${si}.json`, JSON.stringify(out, null, 1));
const cnt = {}; for (const r of out) cnt[r.result.replace(/:.*/, '')] = (cnt[r.result.replace(/:.*/, '')] || 0) + 1;
console.log('요약', JSON.stringify(cnt));
