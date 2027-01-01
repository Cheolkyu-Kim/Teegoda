// 새 예약처 후보를 한 번씩만 열어 봅니다(읽기만, 저장 없음): robots.txt, 첫 화면 상태·제목, 예약·가격 낱말, 안쪽 링크, 약관 속 수집 금지 문구.
// 사용법: node collectors/cpprobe/probe.mjs <목록파일(collectors/cpprobe/*.txt)>
import { readFile } from 'node:fs/promises';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8' };
const get = async (u) => { try { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(20000) }); return { s: r.status, u: r.url, t: await r.text() }; } catch (e) { return { s: 0, u, t: '', e: e.cause?.code || e.message }; } };
const text = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const star = (t) => { const out = []; let on = false, prevUA = false; for (const l of t.split(/\r?\n/)) { const m = l.match(/^\s*(user-agent|disallow|allow|crawl-delay)\s*:\s*(.*?)\s*(#.*)?$/i); if (!m) continue; const k = m[1].toLowerCase(); if (k === 'user-agent') { on = (prevUA && on) || m[2] === '*'; prevUA = true; } else { prevUA = false; if (on && m[2]) out.push(`${k[0] === 'd' ? '-' : k[0] === 'a' ? '+' : 'delay '}${m[2]}`); } } return out.slice(0, 25).join(' '); };
const BAN = /(scrap(e|ing)|crawl|data.?min|robot|spider|automated (means|system|process)|스크래핑|크롤링|자동화|スクレイピング|クローラ|爬蟲|爬虫)/i;
async function one(line) {
  const u = line.split(/\s+/)[0]; const o = new URL(u).origin; const L = [`\n### ${line}`];
  const [rb, h] = await Promise.all([get(o + '/robots.txt'), get(u)]);
  L.push(`robots ${rb.s} ${rb.s === 200 && !/^\s*</.test(rb.t) ? star(rb.t) || '(제한 없음)' : rb.e || '(없음/HTML)'}`);
  const tx = text(h.t);
  L.push(`home ${h.s}${h.e ? ' ' + h.e : ''} ${h.u !== u ? '→ ' + h.u : ''} | ${(h.t.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim().slice(0, 90)} | html ${h.t.length} text ${tx.length}`);
  if (h.s !== 200) return L.join('\n');
  L.push('text: ' + tx.slice(0, 260));
  const price = tx.match(/.{0,25}(?:฿|THB|RM ?|MYR|IDR|Rp\.? ?|PHP|₱|VND|₫|NT\$|US\$|A\$|£|€|¥|￥|원|円|\$) ?[\d][\d,.]{2,}.{0,20}|[\d][\d,.]{3,} ?(?:฿|THB|VND|đ|₫|บาท|원|円).{0,15}/g) || [];
  L.push('price: ' + [...new Set(price)].slice(0, 4).join(' || '));
  const links = [...new Set([...h.t.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), h.u).href; } catch { return ''; } }).filter((x) => /^http/.test(x) && !/\.(css|js|png|jpe?g|svg|ico|woff2?|webp)(\?|$)|facebook|instagram|twitter|youtube|wp-json|googleapis|gstatic/.test(x)))];
  const key = links.filter((x) => /book|tee|course|golf-?club|reserv|yoyaku|calendar|date|visitor|guest|plan|rate|price|san-golf|booking|join|부킹/i.test(x.replace(o, '')));
  L.push(`links ${links.length}: ` + (key.length ? key : links).slice(0, 14).join(' '));
  const term = links.find((x) => /terms|condition|policy\/use|agreement|kiyaku|rule|yakkan|dieu-khoan|tos\b|이용약관/i.test(x.replace(o, '')) && !/cancel|privacy/i.test(x));
  if (term) { const t = await get(term); const tt = text(t.t); const i = tt.search(BAN); L.push(`terms ${t.s} ${term} ${i >= 0 ? '⚠ …' + tt.slice(Math.max(0, i - 120), i + 180) : '수집 금지 낱말 없음(' + tt.length + '자)'}`); }
  return L.join('\n');
}
const list = (await readFile(process.argv[2], 'utf8')).split('\n').map((l) => l.trim()).filter((l) => /^http/.test(l));
let i = 0; await Promise.all(Array.from({ length: 12 }, async () => { while (i < list.length) { const l = list[i++]; try { console.log(await one(l)); } catch (e) { console.log(`\n### ${l}\n오류 ${e.message}`); } } }));
process.exit(0);
