// 공식 홈페이지 2차 조사: 1차에서 예약 화면이 열린 골프장들의 예약 화면을 다시 열고,
// 화면이 부르는 데이터 주소(XHR)와 날짜를 골랐을 때 나오는 티타임 수를 봅니다. 읽기만 합니다(로그인·예약·제출 없음).
// 사용법: node collectors/official/survey2.mjs data/de.json collectors/official/candidates.txt --date 2026-12-10 --shard 0/4
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const [, , input, listFile, ...rest] = process.argv;
const args = Object.fromEntries(rest.reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const [si, sn] = (args.shard ?? '0/1').split('/').map(Number);
const date = args.date; const day = Number(date.slice(8, 10));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const names = new Set((await readFile(listFile, 'utf8')).split('\n').map((s) => s.trim()).filter(Boolean));
const courses = JSON.parse(await readFile(input, 'utf8')).filter((c) => names.has(c.courseName) && (c.website || c.mobileWebsite)).filter((_, i) => i % sn === si);
const browser = await chromium.launch();
const timesIn = (t) => (t.match(/\b(0[5-9]|1\d):[0-5]\d\b/g) || []).length;
for (const c of courses) {
  const page = await browser.newPage({ locale: 'ko-KR' });
  const xhr = new Map();
  page.on('response', async (res) => {
    const rt = res.request().resourceType();
    if (rt !== 'xhr' && rt !== 'fetch' && rt !== 'document') return;
    const u = res.url(); if (/google|naver|kakao\.com\/|facebook|analytics|channel\.io|criteo|doubleclick/i.test(u)) return;
    let n = 0; try { if (rt !== 'document') n = timesIn(await res.text()); } catch {}
    const key = res.request().method() + ' ' + u.replace(/[?#].*/, '');
    xhr.set(key, Math.max(xhr.get(key) || 0, n));
  });
  const line = [c.courseName];
  try {
    await page.goto(c.website || c.mobileWebsite, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await sleep(2500);
    const cand = await page.$$eval('a[href]', (as) => as.map((a) => ({ t: (a.innerText || '').replace(/\s+/g, ' ').trim(), h: a.href })).filter((l) => /예약|부킹|티타임|reserv|booking/i.test(l.t + l.h) && /^https?:/.test(l.h)));
    const target = cand.find((l) => /실시간|티타임|예약/.test(l.t)) || cand[0];
    if (target) { await page.goto(target.h, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {}); await sleep(2500); }
    line.push('예약화면 ' + page.url().replace(/\?.*/, ''));
    const before = timesIn(await page.innerText('body').catch(() => ''));
    // 달력에서 해당 날짜 칸 클릭 시도 (읽기용 이동만)
    let clicked = false;
    for (const f of page.frames()) {
      const el = await f.$(`a:text-is("${day}"), td:text-is("${day}") a, td[data-date*="${date}"], a[href*="${date.replace(/-/g, '')}"], a[onclick*="${date.replace(/-/g, '')}"], a[onclick*="${date}"]`).catch(() => null);
      if (el) { await el.click({ timeout: 5000 }).catch(() => {}); clicked = true; break; }
    }
    await sleep(3500);
    let after = 0; for (const f of page.frames()) after += timesIn(await f.innerText('body').catch(() => ''));
    const pw = !!(await page.$('input[type=password]'));
    line.push(`시각 ${before}→${after}${clicked ? ' (날짜클릭)' : ''}${pw ? ' · 로그인칸' : ''}`);
    const top = [...xhr.entries()].filter(([k]) => !/\.(js|css|png|jpg|gif|svg|woff)/i.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k}${n ? `[${n}]` : ''}`);
    line.push('데이터 ' + top.join(' , '));
  } catch (e) { line.push('오류 ' + String(e.message).slice(0, 50)); }
  console.log(line.join(' | '));
  await page.close(); await sleep(1500);
}
await browser.close();
