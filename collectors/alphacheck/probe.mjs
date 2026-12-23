// 알파 계산기 라이브 점검(로그만). 주소 키는 env CALC_ALPHA_KEY 로만 받고 출력하지 않아요.
import { execSync } from 'node:child_process';
const K = process.env.CALC_ALPHA_KEY || '';
if (K.length < 20) { console.log('키 없음'); process.exit(1); }
const B = 'https://live.teegoda.com';
const st = async (u) => { try { return (await fetch(u, { redirect: 'manual' })).status; } catch (e) { return 'ERR ' + e.message; } };
console.log('틀린 키 /a/xxxx/ →', await st(`${B}/a/wrongwrongwrongwrongwrong/`));
console.log('공개 사이트 teegoda.com/calc/ →', await st('https://teegoda.com/calc/'));
console.log('알파 주소 →', await st(`${B}/a/${K}/`));
const h = await (await fetch(`${B}/a/${K}/`)).text();
console.log('noindex', /noindex/.test(h), '| 분석 스크립트', /googletagmanager|clarity/i.test(h));
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 420, height: 1800 } });
pg.on('pageerror', (e) => console.log('페이지 오류', e.message));
// 패키지 모아보기(list.html): 나라·개수, 업체별 첫 상품을 '원가 계산'으로 열어 읽히는지
{
  const lh = await (await fetch(`${B}/a/${K}/list.html`)).text();
  console.log('list.html', lh.length, '자 | 나라:', [...lh.matchAll(/<h2 id="c-[^"]+">([^<]+) <span class="msg">(\d+)개/g)].map((m) => m[1] + ' ' + m[2]).join(', '));
  { const cells = [...lh.matchAll(/<li data-s="([^"]+)"[\s\S]*?<div class="t">([^<]*)<\/div>[\s\S]*?<div class="f[^"]*">([\s\S]*?)(?:<details|<\/div>)/g)];
    const st = {}; for (const [, s, , c] of cells) { const k = s + ' | ' + (/합계 약/.test(c) ? (/이상/.test(c) ? '합계(일부 미확인)' : '합계') : /18홀마다/.test(c) ? '18홀마다' : /못 찾았/.test(c) ? '못 찾음' : /미확인/.test(c) ? '미확인' : '기타'); st[k] = (st[k] || 0) + 1; }
    console.log('현지 비용 표시', JSON.stringify(st, null, 0));
    for (const [, s, t, c] of cells.filter((x) => /합계 약/.test(x[3])).slice(0, 8)) console.log('  예시', s, '|', t.slice(0, 50), '|', c.replace(/<[^>]+>/g, '').slice(0, 160)); }
  console.log('업체:', (lh.match(/<p class="msg">([^<]+?) · /) || [])[1]);
  const firsts = {}; for (const m of lh.matchAll(/data-s="([^"]+)"[\s\S]*?<a href="\.\/\?(url=[^"]+)">원가 계산/g)) if (!firsts[m[1]]) firsts[m[1]] = m[2];
  for (const [s, u] of Object.entries(firsts)) {
    await pg.goto(`${B}/a/${K}/?${u}`, { waitUntil: 'domcontentloaded' });
    await pg.waitForSelector('#f-fl', { timeout: 90e3 }).catch(() => {}); await pg.waitForTimeout(6000);
    const lh2 = lh.match(/현지에서 따로[^<]*/); if (s === Object.keys(firsts)[0]) console.log('목록 안내:', lh2 && lh2[0]);
    const msg = await pg.evaluate(() => [...document.querySelectorAll('.msg')].map((e) => e.innerText).join(' / ')).catch(() => '');
    const res = await pg.$eval('#result', (e) => e.innerText).catch(() => '(결과 없음)');
    const um = await pg.$eval('#umsg', (e) => e.innerText).catch(() => '');
    console.log(`\n[${s}] ${decodeURIComponent(u).slice(0, 140)}\n 출발일 ${await pg.$eval('#f-dep', (e) => e.value).catch(() => '-')} 박 ${await pg.$eval('#f-n', (e) => e.value).catch(() => '-')} 항공 ${await pg.$eval('#f-fl', (e) => e.value).catch(() => '-')} | ${um}\n ${msg.slice(0, 260)}\n ${res.slice(0, 260).replace(/\n/g, ' ')}`);
  }
}
const urls = [].concat([
  'https://www.golftouro.com/mall/index.html?mode=view&topcode=A&category=GF0604&kcode=GFTHA238288&cate1_cd=GF&cate2_id=54&nat_cd=THA&city_cd=BKK&adpath=GB&bannerID=GF&adaction=Y',
  'https://www.hanatour.com/trp/pkg/CHPC0PKG0200M200?pkgCd=CXG170261227ZEK&depDay=20261227&allSearchKeyword=%EA%B3%A8%ED%94%84&allSearchTab=package&newWin=true',
]);
for (const url of urls) {
  await pg.goto(`${B}/a/${K}/`, { waitUntil: 'domcontentloaded' });
  const inp = await pg.$('input[type=url], #url, input#u');
  if (!inp) { console.log('링크 입력칸 없음'); break; }
  await inp.fill(url); await pg.click('#go');
  await pg.waitForSelector('#f-fl', { timeout: 90e3 }).catch(() => {});
  await pg.waitForTimeout(8000);
  const dep = await pg.$eval('#f-dep', (e) => e.value).catch(() => '-'); const nights = await pg.$eval('#f-n', (e) => e.value).catch(() => '-');
  console.log('출발일', dep, '박', nights);
  const info = await pg.$eval('#fl-info', (e) => e.innerText).catch(() => '(항공 안내 없음)');
  const fl = await pg.$eval('#f-fl', (e) => e.value).catch(() => '-');
  const res = await pg.$eval('#result', (e) => e.innerText).catch(() => '(결과 없음)');
    const msg = await pg.evaluate(() => [...document.querySelectorAll('.msg')].map((e) => e.innerText).join(' / ')).catch(() => '');
  console.log(`\n=== ${new URL(url).host}\n항공 칸: ${fl}\n${info}\n${msg.slice(0, 300)}\n${res.slice(0, 700)}`);
}
await br.close();
