// 화면이 스스로 부르는 공개 데이터 주소를 봅니다(읽기만). 목록 줄: URL
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const list = (await readFile(process.argv[2], 'utf8')).split('\n').map((l) => l.trim()).filter((l) => /^http/.test(l));
const b = await chromium.launch(); let i = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (i < list.length) {
  const [u, click] = list[i++].split(' | '); const p = await b.newPage(); const out = [`\n### ${u}`];
  p.on('response', async (r) => { const q = r.request(); if (!/xhr|fetch/.test(q.resourceType()) || /google|facebook|clarity|tiktok|hotjar|sentry|doubleclick/.test(r.url())) return; let t = ''; try { t = await r.text(); } catch {} out.push(`XHR ${r.status()} ${q.method()} ${r.url().slice(0, 500)} ${(q.postData() || '').slice(0, 500)}\n   ${/apikey/.test(JSON.stringify(q.headers())) ? '[apikey] ' : ''}${t.length} ${t.slice(0, 3500).replace(/\s+/g, ' ')}`); });
  try { await p.goto(u, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {}); if (click) { await p.click(click, { timeout: 5000 }).catch((e) => out.push('click ' + e.message.slice(0, 90))); await p.waitForTimeout(4000); }
    out.push('TEXT ' + (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, /terms/.test(u) ? 25000 : 4000)); out.push('LINKS ' + (await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href))].join(' '))).slice(0, 4000)); } catch (e) { out.push('ERR ' + e.message); }
  console.log(out.join('\n')); await p.close(); } }));
await b.close(); process.exit(0);
