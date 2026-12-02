// 골프매니저(www.teebox.co.kr) 구조 확인 (로그로만 출력)
const B = 'https://www.teebox.co.kr';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\s+/g, ' ');
async function get(p) { await sleep(2500); const r = await fetch(B + p, { headers: H }); const t = await r.text(); console.log(`\n===== ${p} → ${r.status} len=${t.length}`); return t; }
await get('/robots.txt').then((t) => console.log(t.slice(0, 300)));
const home = await get('/');
console.log('HOME LINKS', [...new Set([...home.matchAll(/href="([^"]*(?:board|bbs|transfer|join|date|sdate)[^"]*)"/g)].map((m) => m[1]))].slice(0, 50).join('\n'));
for (const p of ['/bbs/board.php?bo_table=transfer&sca=%EC%96%91%EB%8F%84', '/bbs/board.php?bo_table=transfer&sca=%EC%A1%B0%EC%9D%B8', '/bbs/board.php?bo_table=booking']) {
  const t = await get(p);
  const i = t.indexOf('<tbody'); const j = t.indexOf('</tbody>', i);
  const tb = i >= 0 ? t.slice(i, j) : t;
  const rows = tb.split('</tr>');
  console.log('ROWS', rows.length, rows.slice(0, 3).map((r) => r.replace(/\s+/g, ' ').slice(0, 1800)).join('\n---\n'));
  if (i < 0) console.log('NO TBODY', strip(t).slice(0, 3000));
  console.log('PAGING', (t.match(/<nav class="pg_wrap"[\s\S]{0,1500}/) || [''])[0].replace(/\s+/g, ' ').slice(0, 800));
  console.log('FORM', [...t.matchAll(/<(?:select|input)[^>]*name="(\w+)"[^>]*>/g)].map((m) => m[1]).join(','));
  const id = (t.match(/wr_id=(\d+)/) || [])[1];
  if (id) { const v = await get(p.replace(/&sca=.*$/, '') + `&wr_id=${id}`); const k = v.indexOf('bo_v_con'); console.log('VIEW', strip(v.slice(Math.max(0, v.indexOf('bo_v_info') - 2000), k + 2500)).slice(0, 3500)); }
}
