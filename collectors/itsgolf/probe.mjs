// 이츠골프 구조 확인 3: 부킹·조인 결과 표 행
const B = 'https://www.itsgolf.co.kr';
const date = (process.argv[2] || '2026-12-08').replace(/-/g, '.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
async function req(p, form) { await sleep(2000); const r = await fetch(B + p, { method: 'POST', headers: { ...H, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) }); const t = await r.text(); console.log(`\n===== ${p} ${JSON.stringify(form)} → ${r.status} len=${t.length}`); return t; }
for (const [p, form] of [['/time/time.getTimeList', 'getTimeList'], ['/join/join.getJoinList', 'joinListForm'], ['/time/time.getJoinList', 'joinListForm']]) {
  for (const page of ['1', '2']) {
    const t = await req(p, { searchState: '00', searchGolfId: '0', searchStartDate: date, searchEndDate: date, searchField: '', orderingType: '', isAjax: 'N', isPagingChkDate: 'Y', currentPage: page });
    const cnt = t.match(/총\s*<strong[^>]*>([\d,]+)<\/strong>/); console.log('COUNT', cnt && cnt[1]);
    const tb = t.match(/<tbody id="(?:timeTable|joinTable)[^"]*"[^>]*>([\s\S]*?)<\/tbody>/) || t.match(/<table class="table_style01">[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/);
    if (tb) { const rows = tb[1].split(/<\/tr>/); console.log('ROWS', rows.length, rows.slice(0, 3).map((r) => r.replace(/\s+/g, ' ')).join('\n')); }
    const pg = t.match(/<div class="paging[\s\S]{0,1500}/); console.log('PAGING', pg && pg[0].replace(/\s+/g, ' ').slice(0, 800));
    const gp = t.indexOf('function go_popup'); if (gp >= 0) console.log('GO_POPUP', t.slice(gp, gp + 800).replace(/\s+/g, ' '));
  }
}
