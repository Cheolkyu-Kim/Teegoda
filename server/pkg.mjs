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
  const html = buf.toString('utf8');
  if (/captcha|recaptcha|hcaptcha|cf-challenge|로그인이 필요/i.test(html) && html.length < 60000) return done({ ok: false, reason: 'blocked' });
  const { title, text } = htmlToText(html);
  return done({ ok: true, url: u.href, title, text, short: text.length < 400 });
}
setInterval(() => { for (const [k, v] of cache) if (Date.now() - v.at > 10 * 60e3) cache.delete(k); }, 60e3).unref();
