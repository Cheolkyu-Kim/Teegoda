const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const B = 'https://reserve.accordiagolf.com';
const s = await fetch(`${B}/search/regular/?/date/20261230/term/1/gid/030/exflpl/1`, { headers: H });
const ck = (s.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
const h = await s.text();
const form = (h.match(/<form[^>]*class="[^"]*settingStartForm[\s\S]*?<\/form>/) || [''])[0]; console.log('form:', form.replace(/\s+/g, ' ').slice(0, 800));
// PC 목록 영역에서 추가요금 구조
const i = h.indexOf('追加料金'); console.log('pc html around 追加料金:', h.slice(i - 300, i + 500).replace(/\s+/g, ' '));
for (const [m, u] of [['GET', `${B}/settingCourseAndTime/?gid=030&pid=30300000000000004067&date=2026/12/30`]]) {
  await sleep(1500);
  const r = await fetch(u, { method: m, headers: { ...H, Cookie: ck, Referer: `${B}/search/regular/` }, redirect: 'manual' });
  const t = await r.text();
  console.log(`\n### ${m} ${u} → ${r.status} ${r.headers.get('location') || ''} ${t.length}`);
  const hits = new Set(); for (const x of txt(t).matchAll(/.{0,120}(割増|追加料金|2B|3B|ログイン).{0,160}/g)) hits.add(x[0]);
  [...hits].slice(0, 15).forEach((x) => console.log('  - ' + x));
}
