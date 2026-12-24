// 골페이스 가입·로그인·결제 공개 화면 확인 (계정 만들지 않음). 로그만.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.5' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(800); try { const r = await fetch(u, { redirect: 'manual', headers: H, signal: AbortSignal.timeout(45000) }); return { s: r.status, loc: r.headers.get('location'), t: await r.text() }; } catch (e) { return { s: 0, t: String(e) }; } }
const txt = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const B = 'https://tickets.golface.com.tw';
const pages = ['/general/user/login', '/general/user/register', '/general/user/signup', '/home/faq', '/home/qa', '/home/terms', '/home/privacy', '/home/policy', '/home/payment', '/home/help', '/home/about'];
const login = await get(B + '/general/user/login');
const links = [...new Set([...login.t.matchAll(/href="([^"#]+)"/g)].map((m) => m[1]))];
console.log('login links:', links.filter((l) => !/\.(css|png|jpg|ico|svg)/.test(l)).join(' | '));
for (const m of login.t.matchAll(/<(input|select|button|a)[^>]*>/g)) if (/name=|type=|login|google|line|apple|facebook|guest|訪客|註冊|國碼|country/i.test(m[0])) console.log('  el', m[0].slice(0, 220));
for (const p of [...pages, ...links.filter((l) => /register|signup|faq|terms|rule|policy|help|qa|guide|service/i.test(l))]) {
  const u = p.startsWith('http') ? p : B + (p.startsWith('/') ? p : '/' + p);
  const r = await get(u); const t = txt(r.t);
  console.log(`\n### ${u} → ${r.s} ${r.loc || ''} (${t.length})`);
  for (const m of r.t.matchAll(/<(input|select|option)[^>]*>[^<]{0,40}/g)) if (/phone|mobile|tel|手機|國碼|country|\+8|身分|ID|passport|護照/i.test(m[0])) console.log('  el', m[0].slice(0, 200));
  const hits = new Set();
  for (const m of t.matchAll(/[^。！？.]{0,90}(手機|簡訊|驗證碼|國碼|身分證|護照|外國|海外|國外|信用卡|VISA|Master|JCB|LINE|Google|Apple|Facebook|訪客|非會員|海外|台灣|臺灣|電話|SMS|携帯|クレジット|外国)[^。！？.]{0,90}/g)) hits.add(m[0].trim());
  [...hits].slice(0, 25).forEach((x) => console.log('  - ' + x));
}
