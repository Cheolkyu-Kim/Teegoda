// 공식 홈페이지 전경 사진 찾기: 골프장 이름 → 홈페이지 주소 목록(homepages.json)을 받아, 홈페이지 첫 화면에서
// 가장 큰 가로 사진(로고·아이콘·버튼 제외)을 고릅니다. 사진은 내려받지 않고 주소만 기록합니다(화면에서 원래 주소로 띄움).
// - robots.txt 가 막은 사이트, 403/429 응답은 건너뜁니다(우회하지 않음).
// - 결과: out/found.json { 이름: { image, page, w, h } }, out/missed.json, 그리고 사람이 확인할 수 있는 out/sheet.html
// 사용법: node collectors/course-images/find.mjs [--in collectors/course-images/homepages.json] [--out out]
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]] : null)).filter(Boolean));
const IN = args.in || 'collectors/course-images/homepages.json';
const OUT = args.out || 'out';
const UA = 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison; course photo credit)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BAD = /logo|icon|ico_|_ico|btn|button|bullet|arrow|sns|kakao|naver|insta|facebook|youtube|blog|qr|popup|pop_|map|loading|blank|spacer|line|dot|tab_|menu|gnb|lnb|footer|banner_s|thumb_s|award|cert|partner|weather|txt_|text_|title_|tit_|copy|favicon|sprite|play|close|prev|next|top_/i;
const GOOD = /main|visual|vis|course|hole|slide|key|hero|bg|intro|club|view|img|photo|landscape|full/i;

async function get(url, opt = {}) {
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), ...opt, headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9', ...(opt.headers || {}) } });
  return r;
}
async function text(url) {
  const r = await get(url);
  if (r.status === 403 || r.status === 429) throw new Error(`차단 응답 ${r.status}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  let t = buf.toString('utf8');
  if (/charset=["']?euc-kr/i.test(t.slice(0, 3000)) || /euc-kr/i.test(r.headers.get('content-type') || '')) t = new TextDecoder('euc-kr').decode(buf);
  return { t, url: r.url };
}
const robotsCache = new Map();
async function allowed(u) {
  const { origin, pathname } = new URL(u);
  if (!robotsCache.has(origin)) {
    let rules = [];
    try {
      const r = await get(`${origin}/robots.txt`);
      if (r.ok) {
        let on = false;
        for (const line of (await r.text()).split(/\r?\n/)) {
          const [k, ...v] = line.split(':'); const val = v.join(':').trim();
          if (/^user-agent$/i.test(k.trim())) on = val === '*' || /tigoda/i.test(val);
          else if (on && /^disallow$/i.test(k.trim()) && val) rules.push(val);
        }
      }
    } catch { /* robots 없음 */ }
    robotsCache.set(origin, rules);
  }
  return !robotsCache.get(origin).some((p) => pathname.startsWith(p.replace(/\*.*$/, '')));
}
// 사진 크기: 앞부분만 받아 JPEG/PNG/WebP/GIF 머리에서 읽습니다.
async function size(u) {
  try {
    const r = await get(u, { headers: { Range: 'bytes=0-262143' } });
    if (!r.ok && r.status !== 206) return null;
    const b = Buffer.from(await r.arrayBuffer());
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: 'png' };
    if (b.slice(0, 3).toString() === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8), type: 'gif' };
    if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
      const f = b.slice(12, 16).toString();
      if (f === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, type: 'webp' };
      if (f === 'VP8L') { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1, type: 'webp' }; }
      if (f === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), type: 'webp' };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), type: 'jpg' };
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch { /* 못 읽음 */ }
  return null;
}
function candidates(html, base) {
  const out = new Set();
  const abs = (u) => { try { const x = new URL(u.trim().replace(/&amp;/g, '&'), base); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
  const add = (u) => { const a = u && abs(u); if (a && /\.(jpe?g|png|webp)(\?|$)/i.test(a) && !BAD.test(a.split('/').pop())) out.add(a); };
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/gi)) add((m[0].match(/content=["']([^"']+)/i) || [])[1]);
  for (const m of html.matchAll(/<(?:img|source)[^>]+>/gi)) for (const a of ['src', 'data-src', 'data-original', 'data-lazy', 'srcset', 'data-bg', 'data-background']) { const v = (m[0].match(new RegExp(`\\s${a}=["']([^"']+)`, 'i')) || [])[1]; if (v) for (const p of v.split(',')) add(p.trim().split(/\s+/)[0]); }
  for (const m of html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) add(m[1]);
  for (const m of html.matchAll(/poster=["']([^"']+)/gi)) add(m[1]);
  for (const m of html.matchAll(/["']([^"'\s]+\.(?:jpe?g|webp))["']/gi)) add(m[1]);
  return [...out];
}
const links = (html, base, re) => [...html.matchAll(re)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), base).href; } catch { return null; } }).filter(Boolean);

async function pageImages(url, depth = 0) {
  if (!(await allowed(url))) throw new Error('robots.txt 금지');
  const { t, url: real } = await text(url);
  let cands = candidates(t, real);
  // 첫 화면이 프레임·이동(meta refresh, location.href)만 있는 옛 홈페이지면 한 번 따라갑니다.
  if (depth < 2) {
    const next = [
      ...links(t, real, /<i?frame[^>]+src=["']([^"']+)/gi),
      ...links(t, real, /http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"'>]+)/gi),
      ...links(t, real, /(?:location\.href|location\.replace|location)\s*[=(]\s*["']([^"']+)["']/gi),
    ].filter((u) => new URL(u).host.split('.').slice(-2).join('.') === new URL(real).host.split('.').slice(-2).join('.')).slice(0, 3);
    if (cands.length < 3) for (const n of next) { try { cands = cands.concat((await pageImages(n, depth + 1)).cands); } catch { /* 다음 */ } }
  }
  // 첫 화면 배경 사진이 CSS 파일에 있는 경우가 많아, 같은 사이트 CSS 몇 개도 봅니다.
  for (const css of links(t, real, /<link[^>]+href=["']([^"']+\.css[^"']*)["']/gi).filter((u) => new URL(u).host === new URL(real).host).slice(0, 4)) {
    try { const c = await text(css); cands = cands.concat(candidates(c.t, c.url)); } catch { /* 다음 */ }
  }
  return { cands: [...new Set(cands)], page: real };
}

const list = JSON.parse(await readFile(IN, 'utf8'));
const found = {}, missed = {};
for (const [name, urls] of Object.entries(list)) {
  // 주소를 여러 개 주면 앞에서부터 열리는 첫 주소를 씁니다(계열 골프장의 하위 주소 추정 등).
  let url = null;
  try {
    let got = null, lastErr = null;
    for (const u of [].concat(urls)) { try { got = await pageImages(u); url = u; break; } catch (e) { lastErr = e; } }
    if (!got) throw lastErr || new Error('열리는 주소 없음');
    const { cands } = got;
    const scored = [];
    for (const u of cands.slice(0, 40)) {
      const s = await size(u);
      if (!s || s.w < 900 || s.h < 400 || s.w < s.h * 1.2 || s.w > s.h * 4) continue;
      scored.push({ u, ...s, score: s.w * s.h * (GOOD.test(u) ? 1.3 : 1) * (s.type === 'jpg' || s.type === 'webp' ? 1.2 : 1) });
      await sleep(150);
    }
    scored.sort((a, b) => b.score - a.score);
    if (scored[0]) { found[name] = { image: scored[0].u, page: url, w: scored[0].w, h: scored[0].h, alt: scored.slice(1, 4).map((x) => x.u) }; console.log(`${name}: ${scored[0].w}x${scored[0].h} ${scored[0].u}`); }
    else { missed[name] = { url, why: `큰 가로 사진 없음 (후보 ${cands.length}개)` }; console.log(`${name}: 사진 못 찾음 (후보 ${cands.length}개)`); }
  } catch (e) { missed[name] = { url: urls, why: e.message }; console.log(`${name}: ${e.message}`); }
  await sleep(800);
}
await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/found.json`, JSON.stringify(found, null, 1));
await writeFile(`${OUT}/missed.json`, JSON.stringify(missed, null, 1));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
await writeFile(`${OUT}/sheet.html`, `<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px}div.g{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}figure{margin:0}img{width:100%;height:120px;object-fit:cover;background:#ddd;display:block}figcaption{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style><div class="g">${Object.entries(found).map(([n, f], i) => `<figure><img referrerpolicy="no-referrer" data-n="${esc(n)}" src="${esc(f.image)}" onerror="this.dataset.fail=1"><figcaption>${i + 1}. ${esc(n)}</figcaption></figure>`).join('')}</div><script>setTimeout(()=>{document.body.dataset.fail=JSON.stringify([...document.images].filter(i=>i.dataset.fail||!i.naturalWidth).map(i=>i.dataset.n))},20000)</script>`);
console.log(`찾음 ${Object.keys(found).length}곳, 못 찾음 ${Object.keys(missed).length}곳`);
