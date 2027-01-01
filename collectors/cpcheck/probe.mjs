// 새 예약처 후보를 눈으로 확인하는 도구(읽기만, 저장 없음). GitHub Actions '출처 구조 확인'(probe.yml)에서 source=cpcheck 로 돌립니다.
// 차단(403·429)이나 로그인은 우회하지 않고, 응답 그대로 로그에 남깁니다. 목록은 줄마다 주소 하나인 글을 gzip+base64 로 바꾼 값.
//   arg: dump <목록>          화면 원문을 로그에 압축해 남김. 줄: URL [| POST본문 | 헤더JSON]
//   arg: xhr <목록>           화면이 스스로 부르는 공개 데이터 주소를 봄. 줄: URL [| 누를 곳]
//   arg: run <출처> <날짜,..>  수집기를 한 번 시험하고 결과 파일을 로그에 남김
import { gzipSync, gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [mode, arg, days] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pack = (t) => gzipSync(t).toString('base64');
const list = mode === 'run' ? [] : gunzipSync(Buffer.from(arg, 'base64')).toString('utf8').split('\n').map((l) => l.trim()).filter((l) => /^https?:/.test(l));
let i = 0;
const many = (n, fn) => Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(k, list[k].split(' | ')); } }));
const UA = 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)';

if (mode === 'run') {
  if (!/^[a-z-]+$/.test(arg)) throw new Error('출처 이름을 확인하세요.');
  const ds = days.split(',');
  console.log(execFileSync('node', [`collectors/${arg}/fetch.mjs`, '--dates', ds.join(' ')], { encoding: 'utf8', maxBuffer: 1e8 }));
  ds.forEach((d, k) => { let t = ''; try { t = readFileSync(`data/${arg}-${d}.json`, 'utf8'); } catch { /* 그 날짜는 없음 */ } console.log(`@@${k} 200 ${d} ${pack(t)}`); });
} else if (mode === 'dump') {
  const last = new Map();
  await many(10, async (n, [u, body, h]) => {
    const host = new URL(u).host, at = Math.max(Date.now(), (last.get(host) || 0) + 1500); last.set(host, at); await sleep(at - Date.now());
    try {
      const r = await fetch(u, { method: body ? 'POST' : 'GET', body: body || undefined, headers: { 'User-Agent': UA, 'Accept-Language': 'en,ko;q=0.8', ...(body ? { 'Content-Type': body[0] === '{' ? 'application/json' : 'application/x-www-form-urlencoded' } : {}), ...(h ? JSON.parse(h) : {}) }, signal: AbortSignal.timeout(30000) });
      console.log(`@@${n} ${r.status} ${r.url} ${pack((await r.text()).slice(0, 1500000))}`);
    } catch (e) { console.log(`@@${n} 0 ${u} ${pack(String(e.cause?.code || e.message))}`); }
  });
} else if (mode === 'xhr') {
  const { chromium } = await import('playwright'), b = await chromium.launch();
  await many(5, async (n, [u, click]) => {
    const p = await b.newPage(), out = [`\n### ${u}`];
    p.on('response', async (r) => {
      const q = r.request();
      if (!/xhr|fetch/.test(q.resourceType()) || /google|facebook|clarity|tiktok|hotjar|sentry|doubleclick/.test(r.url())) return;
      let t = ''; try { t = await r.text(); } catch { /* 본문 없음 */ }
      out.push(`XHR ${r.status()} ${q.method()} ${r.url().slice(0, 500)} ${(q.postData() || '').slice(0, 500)}\n   ${t.length} ${t.slice(0, 3500).replace(/\s+/g, ' ')}`);
    });
    try {
      await p.goto(u, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      if (click) { await p.click(click, { timeout: 5000 }).catch((e) => out.push('click ' + e.message.slice(0, 90))); await p.waitForTimeout(4000); }
      out.push('TEXT ' + (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, /terms/.test(u) ? 25000 : 4000));
      out.push('LINKS ' + (await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href))].join(' '))).slice(0, 4000));
    } catch (e) { out.push('ERR ' + e.message); }
    console.log(out.join('\n')); await p.close();
  });
  await b.close();
} else throw new Error('dump, xhr, run 중 하나를 고르세요.');
process.exit(0);
