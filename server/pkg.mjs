// 패키지 원가계산기(/calc/)용 상품 페이지 읽기: 사용자가 넣은 링크 한 개를 그 자리에서 한 번 열어 글자만 돌려줍니다.
// - 저장하지 않아요(메모리 10분 캐시만). 로그인·캡차·403 은 우회하지 않고 그대로 '못 읽음'으로 돌려줍니다.
// - robots.txt 가 막은 경로와 약관상 자동 수집을 막은 곳(네이버 스마트스토어 등)은 열지 않고 '붙여넣기·캡처'로 안내해요.
// - 내부망 주소(127.0.0.1, 10.x, 169.254.x 등)는 열지 않습니다(서버 안쪽을 들여다보는 요청 차단).
import dns from 'node:dns/promises';
import net from 'node:net';

const UA = 'TeegodaPackageCalc/1.0 (+https://teegoda.com/calc/)';
const NO_FETCH = /(^|\.)(smartstore\.naver\.com|brand\.naver\.com|shopping\.naver\.com|m\.smartstore\.naver\.com|coupang\.com|instagram\.com|facebook\.com)$/i;
const MAX_BYTES = 3e6;
const cache = new Map();

const privateIp = (ip) => {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const s = ip.toLowerCase();
  return s === '::1' || s === '::' || s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80') || s.startsWith('::ffff:') && privateIp(s.slice(7));
};

async function safeHost(host) {
  const addrs = await dns.lookup(host, { all: true });
  return addrs.length && addrs.every((a) => !privateIp(a.address));
}

// robots.txt 의 'User-agent: *' 와 우리 이름 묶음에서 Disallow 만 봅니다(가장 긴 규칙 우선, Allow 가 이기면 허용).
async function robotsOk(u) {
  try {
    const r = await fetch(new URL('/robots.txt', u), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8e3), redirect: 'follow' });
    if (!r.ok) return true;
    const lines = (await r.text()).split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim());
    let on = false; const rules = [];
    for (const l of lines) {
      const m = l.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue;
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === 'user-agent') on = v === '*' || /teegoda/i.test(v);
      else if (on && (k === 'disallow' || k === 'allow') && v) rules.push([k, v]);
    }
    const path = u.pathname + u.search;
    const hit = rules.filter(([, v]) => path.startsWith(v.replace(/\*.*$/, ''))).sort((a, b) => b[1].length - a[1].length)[0];
    return !hit || hit[0] === 'allow';
  } catch { return true; }
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
export function htmlToText(html) {
  const title = decode((html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)/i) || html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim();
  const body = html.replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|table|section|dd|dt)>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const text = decode(body).split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
  return { title, text: text.slice(0, 40000) };
}

export async function readPackage(raw, hop = 0) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { return { ok: false, reason: 'bad-url' }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return { ok: false, reason: 'bad-url' };
  if (NO_FETCH.test(u.hostname)) return { ok: false, reason: 'no-fetch', host: u.hostname };
  const key = u.href;
  const c = cache.get(key);
  if (c && Date.now() - c.at < 10 * 60e3) return c.r;
  const done = (r) => { cache.set(key, { at: Date.now(), r }); return r; };
  if (!(await safeHost(u.hostname).catch(() => false))) return { ok: false, reason: 'bad-url' };
  if (!(await robotsOk(u))) return done({ ok: false, reason: 'robots', host: u.hostname });
  let r;
  try { r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'ko-KR,ko;q=0.9' }, redirect: 'manual', signal: AbortSignal.timeout(15e3) }); } catch (e) { return done({ ok: false, reason: 'error', note: String(e.message || e).slice(0, 120) }); }
  // 다른 곳으로 보내면 한 번만 따라가되, 그 주소도 같은 검사를 거칩니다.
  if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
    const next = new URL(r.headers.get('location'), u);
    if (next.href === u.href || hop >= 2) return done({ ok: false, reason: 'error', note: 'redirect' });
    return readPackage(next.href, hop + 1);
  }
  if (r.status === 401 || r.status === 403 || r.status === 429) return done({ ok: false, reason: 'blocked', status: r.status });
  if (!r.ok) return done({ ok: false, reason: 'error', status: r.status });
  if (!/text\/html|application\/xhtml/i.test(r.headers.get('content-type') || '')) return done({ ok: false, reason: 'not-html' });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_BYTES) return done({ ok: false, reason: 'too-big' });
  // 골프투어처럼 EUC-KR 로 된 옛 페이지가 많아요. 헤더나 <meta charset> 의 문자셋으로 풉니다.
  const cs = ((r.headers.get('content-type') || '').match(/charset=([\w-]+)/i) || buf.subarray(0, 4096).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  let html;
  try { html = new TextDecoder(/^(euc-kr|ks_c_5601-1987|cp949|x-windows-949)$/i.test(cs) ? 'euc-kr' : cs).decode(buf); } catch { html = buf.toString('utf8'); }
  if (/captcha|recaptcha|hcaptcha|cf-challenge|로그인이 필요/i.test(html) && html.length < 60000) return done({ ok: false, reason: 'blocked' });
  const st = htmlToText(html);
  // 하나투어처럼 화면을 띄운 뒤 가격·일정을 채우는 페이지는 HTML 에 빈 틀만 있어요('NaN원', '가격예정').
  // 그럴 때만 서버의 헤드리스 브라우저로 한 번 그려서 글자를 읽습니다(같은 robots 규칙, 저장 없음).
  if (looksEmpty(st.text)) {
    const r2 = await render(u.href).catch((e) => ({ err: String(e.message || e).slice(0, 120) }));
    if (r2?.text && r2.text.length > st.text.length * 0.8) return done({ ok: true, url: u.href, title: r2.title || st.title, text: r2.text.slice(0, 40000), rendered: true, short: r2.text.length < 400 });
  }
  return done({ ok: true, url: u.href, title: st.title, text: st.text, short: st.text.length < 400 });
}

export const looksEmpty = (t) => t.length < 1500 || /NaN\s*원|가격\s*예정|월\s*NaN|\{\{\s*\w+/.test(t) || !/\d{1,3}(,\d{3})+\s*원/.test(t);

// 헤드리스 브라우저(playwright, 서버에 설치돼 있어요)를 하나 띄워 두고 한 번에 한 페이지만 그립니다. 20초 안에 끝내요.
let browser = null, busy = Promise.resolve();
async function render(url) {
  const run = async () => {
    if (!browser) { const { chromium } = await import('playwright'); browser = await chromium.launch({ args: ['--no-sandbox'] }); }
    const ctx = await browser.newContext({ userAgent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 ${UA}`, locale: 'ko-KR' });
    // 이미지·영상·글꼴은 받지 않아요(글자만 필요). 내부망 주소로 가는 요청은 막아요.
    await ctx.route('**/*', async (rt) => {
      const rq = rt.request();
      if (['image', 'media', 'font'].includes(rq.resourceType())) return rt.abort();
      try { const h = new URL(rq.url()).hostname; if (!(await safeHost(h).catch(() => false))) return rt.abort(); } catch { return rt.abort(); }
      return rt.continue();
    });
    const pg = await ctx.newPage();
    try {
      await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 15e3 });
      const t0 = Date.now();
      while (Date.now() - t0 < 12e3) { await pg.waitForTimeout(1000); const t = await pg.evaluate(() => document.body?.innerText || ''); if (!looksEmpty(t)) break; }
      for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(400); }
      return { title: await pg.title(), text: (await pg.evaluate(() => document.body?.innerText || '')).split('\n').map((l) => l.trim()).filter(Boolean).join('\n') };
    } finally { await ctx.close(); }
  };
  const p = busy.then(run, run);
  busy = p.catch(() => {});
  return p;
}
setInterval(() => { for (const [k, v] of cache) if (Date.now() - v.at > 10 * 60e3) cache.delete(k); }, 60e3).unref();
