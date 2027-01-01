// 새 예약처 후보를 눈으로 확인하는 도구(읽기만, 저장 없음). GitHub Actions '출처 구조 확인'(probe.yml)에서 source=cpcheck 로 돌립니다.
// 차단(403·429)이나 로그인은 우회하지 않고, 응답 그대로 로그에 남깁니다. 목록은 줄마다 주소 하나인 글을 gzip+base64 로 바꾼 값.
//   arg: dump <목록>          화면 원문을 로그에 압축해 남김. 줄: URL [| POST본문 | 헤더JSON]
//   arg: xhr <목록>           화면이 스스로 부르는 공개 데이터 주소를 봄. 줄: URL [| 누를 곳]
//   arg: walk <목록>         결제 직전 화면까지 눌러 보기(접수·결제 버튼 앞에서 멈춤). 줄: {n, u, s:[[동작, 대상, 값]]}
//   arg: run <출처> <날짜,..>  수집기를 한 번 시험하고 결과 파일을 로그에 남김
import { gzipSync, gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [mode, arg, days] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pack = (t) => gzipSync(t).toString('base64');
const list = mode === 'run' || mode === 'walk' ? [] : gunzipSync(Buffer.from(arg, 'base64')).toString('utf8').split('\n').map((l) => l.trim()).filter((l) => /^https?:/.test(l));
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
} else if (mode === 'walk') {
  // 결제 직전 화면까지 눌러 보며 금액·수수료를 확인합니다. 예약을 접수하거나 결제하는 버튼과 개인 정보 칸은 목록에 넣지 않습니다.
  const { chromium } = await import('playwright'), b = await chromium.launch();
  const all = gunzipSync(Buffer.from(arg, 'base64')).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); let w = 0;
  const STOP = /place.?order|결제하기|주문하기|신청하기|예약 ?요청|申し込む|送信|confirm booking|send (request|booking)|submit/i;
  const look = (p, n) => p.evaluate((max) => {
    const vis = (e) => e.offsetParent !== null || e.type === 'hidden', sel = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.name ? `[name=${e.name}]` : ''}${!e.id && !e.name && e.className ? '.' + String(e.className).trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
    const c = [...document.querySelectorAll('main *, form *, body *')].filter((e, i, a) => a.indexOf(e) === i && /^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(e.tagName) && vis(e)).slice(0, 70).map((e) => `${sel(e)}${e.type ? ':' + e.type : ''}=${e.tagName === 'SELECT' ? [...e.options].slice(0, 8).map((o) => o.value + '/' + o.text.trim()).join(',') : (e.value || e.innerText || e.placeholder || '').trim().slice(0, 50)}`);
    const links = [...document.querySelectorAll('a')].filter((a) => vis(a) && /book|예약|cart|장바구니|予約|checkout|đặt|결제/i.test(a.innerText + a.className)).slice(0, 12).map((a) => `${a.innerText.trim().slice(0, 30)}(${sel(a)})→${a.href.slice(0, 140)}`);
    return 'URL ' + location.href + '\nTEXT ' + document.body.innerText.replace(/\s+/g, ' ').slice(0, max) + '\nCTRL ' + c.join(' ¦ ').slice(0, 5000) + '\nLINK ' + links.join(' ¦ ');
  }, n);
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (w < all.length) {
      const t = all[w++], out = [`\n### ${t.n} ${t.u}`], ctx = await b.newContext({ userAgent: UA, locale: t.l || 'ko-KR', viewport: { width: 1280, height: 1600 } }), p = await ctx.newPage();
      p.on('dialog', (d) => { out.push('DIALOG ' + d.message().slice(0, 300)); d.dismiss().catch(() => {}); });
      if (t.x) p.on('response', async (r) => { if (r.request().method() !== 'GET' || /xhr|fetch/.test(r.request().resourceType())) { if (!new RegExp(t.x).test(r.url())) return; let x = ''; try { x = await r.text(); } catch { /* 없음 */ } out.push(`XHR ${r.status()} ${r.request().method()} ${r.url().slice(0, 300)} ${(r.request().postData() || '').slice(0, 400)} => ${x.slice(0, 1500).replace(/\s+/g, ' ')}`); } });
      try {
        const r = await p.goto(t.u, { waitUntil: 'domcontentloaded', timeout: 40000 }); out.push('HTTP ' + r?.status()); await p.waitForTimeout(t.w || 4000);
        for (const [k, a, v] of t.s || []) {
          try {
            if (k === 'click') { const e = p.locator(a).first(), name = await e.evaluate((x) => x.innerText || x.value || ''); if (STOP.test(name)) { out.push(`STOP '${name.trim()}' 앞에서 멈춤`); break; } await e.click({ timeout: 6000, force: !!v }); }
            else if (k === 'sel') await p.locator(a).first().selectOption(v, { timeout: 6000 });
            else if (k === 'fill') await p.locator(a).first().fill(v, { timeout: 6000 });
            else if (k === 'js') out.push('JS ' + String(JSON.stringify(await p.evaluate(a))).slice(0, 3000));
            else if (k === 'go') await p.goto(a, { waitUntil: 'domcontentloaded', timeout: 40000 });
            else if (k === 'see') out.push(await look(p, a || 4000));
            await p.waitForTimeout(k === 'wait' ? a : 1500);
          } catch (e) { out.push(`${k} ${a}: ${e.message.slice(0, 160).replace(/\s+/g, ' ')}`); }
        }
        out.push(await look(p, t.t || 6000));
      } catch (e) { out.push('ERR ' + e.message.slice(0, 200)); }
      console.log(out.join('\n')); await ctx.close();
    }
  }));
  await b.close();
} else throw new Error('dump, xhr, run, walk 중 하나를 고르세요.');
process.exit(0);
