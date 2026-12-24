// 아코디아·자란 인원 할증(割増) 정보가 공개 화면에 있는지 확인. 로그만.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); try { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(45000) }); return { s: r.status, t: await r.text() }; } catch (e) { return { s: 0, t: String(e) }; } }
const txt = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
for (const gid of ['030', '373', '381']) {
  const u = `https://reserve.accordiagolf.com/search/regular/?/date/20261230/term/1/gid/${gid}/exflpl/1`;
  const r = await get(u); const h = r.t;
  console.log(`\n### accordia ${gid} → ${r.s} ${h.length}`);
  const hits = new Set(); for (const m of txt(h).matchAll(/.{0,80}(割増|追加料金|2B|3B|2名|3名|2サム|3サム).{0,80}/g)) hits.add(m[0]);
  [...hits].slice(0, 15).forEach((x) => console.log('  - ' + x));
  const links = [...new Set([...h.matchAll(/(?:href|action)="([^"]*(?:plan|detail|setting)[^"]*)"/gi)].map((m) => m[1]))].slice(0, 8); console.log('  links', links.join(' | '));
  const f = [...h.matchAll(/function submitSettingStart_0302[\s\S]{0,600}/g)].map((m) => m[0]); if (f[0]) console.log('  fn', f[0].replace(/\s+/g, ' ').slice(0, 600));
  const sp = h.split('<div class="m-plan-sp -search-result">')[1]; if (sp) console.log('  first plan html:', sp.replace(/\s+/g, ' ').slice(0, 2500));
}
for (const u of ['https://golf-jalan.net/gc21032/plan/19642310/', 'https://golf-jalan.net/gc02343/plan/22750329/']) {
  const r = await get(u); const t = txt(r.t);
  console.log(`\n### jalan ${u} → ${r.s}`);
  const hits = new Set(); for (const m of t.matchAll(/.{0,100}(割増|追加料金|2名|3名|2サム|1組).{0,100}/g)) hits.add(m[0]);
  [...hits].slice(0, 15).forEach((x) => console.log('  - ' + x));
}
