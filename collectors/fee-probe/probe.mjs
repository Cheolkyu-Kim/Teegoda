const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'zh-TW,zh;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(800); try { const r = await fetch(u, { redirect: 'manual', headers: H, signal: AbortSignal.timeout(45000) }); return { s: r.status, loc: r.headers.get('location'), t: await r.text() }; } catch (e) { return { s: 0, t: String(e) }; } }
const txt = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const B = 'https://tickets.golface.com.tw';
const reg = await get(B + '/general/user/register');
const navLinks = [...new Set([...reg.t.matchAll(/<a[^>]*href="([^"#]+)"[^>]*>\s*([^<]{1,12})</g)].map((m) => `${m[2].trim()}=${m[1]}`))];
console.log('nav:', navLinks.join(' | ').slice(0, 1500));
const js = [...reg.t.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
for (const m of js.matchAll(/[^\n;]{0,120}(nationCode|nationalCode|intlTel|886|sms|SMS|簡訊|驗證|country|國碼|onlyCountries|preferredCountries|initialCountry)[^\n;]{0,160}/g)) console.log('  js', m[0].trim().slice(0, 280));
for (const m of reg.t.matchAll(/<script[^>]*src="([^"]+)"/g)) console.log('  src', m[1]);
const lu = await get(B + '/general/user/login?type=username'); console.log('\nusername login text:', txt(lu.t).slice(-500));
for (const p of ['/pages/info/terms', '/pages/info/service', '/pages/info/refund', '/pages/info/faq', '/pages/info/qa', '/pages/info/about', ...navLinks.map((x) => x.split('=').slice(1).join('=')).filter((u) => /faq|qa|refund|question|help|info/i.test(u))]) {
  const u = p.startsWith('http') ? p : B + p; const r = await get(u); const t = txt(r.t);
  console.log(`\n### ${u} → ${r.s} (${t.length})`);
  const hits = new Set();
  for (const m of t.matchAll(/[^。；!?]{0,100}(手機|簡訊|驗證|國碼|身分證|護照|外國|海外|國外|境外|信用卡|VISA|Visa|Master|JCB|銀聯|LINE Pay|Apple|Google|街口|訪客|非會員|中華民國|國籍|居留|電話號碼|發票|統一編號|手續費|刷卡)[^。；!?]{0,100}/g)) hits.add(m[0].trim());
  [...hits].slice(0, 20).forEach((x) => console.log('  - ' + x.slice(0, 260)));
}
