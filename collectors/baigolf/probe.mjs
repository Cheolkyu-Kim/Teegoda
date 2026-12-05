// 바이골프 검색창의 지역(성·시) 목록이 어디서 오는지 찾습니다: 화면이 불러오는 스크립트에서 지역 데이터와 조회 주소를 봅니다. 공개 화면만 읽습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const h = await (await fetch(`${B}/list_c.php?lan=ko_kr`, { headers: H })).text();
const srcs = [...h.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
console.log('SRCS', JSON.stringify(srcs));
for (const src of srcs.filter((s) => !/googleapis|gstatic|google-analytics|googletag|baidu|cdnjs|jsdelivr/i.test(s))) {
  await sleep(700);
  try {
    const js = await (await fetch(new URL(src, B).href, { headers: H })).text();
    const urls = [...new Set([...js.matchAll(/["'`]([a-zA-Z_/]+\.php(?:\?[^"'`]{0,50})?)["'`]/g)].map((x) => x[1]))];
    const hit = ['area_tab_nav', 'region_select', 'keyword_search', '7187', 'provinces'].filter((k) => js.includes(k));
    console.log('JS', src, js.length, JSON.stringify(urls.slice(0, 20)), JSON.stringify(hit));
    for (const k of ['area_tab_nav', 'keyword_search']) { const i = js.indexOf(k); if (i >= 0) console.log('CTX', src, k, js.slice(Math.max(0, i - 600), i + 900).replace(/\s+/g, ' ')); }
  } catch (e) { console.log('ERR', src, e.message); }
}
// 페이지 안 인라인 스크립트에서
for (const k of ['area_tab_nav', 'keyword_search', 'region_select']) { let i = -1, n = 0; while ((i = h.indexOf(k, i + 1)) >= 0 && n++ < 4) console.log('IN', k, h.slice(Math.max(0, i - 300), i + 700).replace(/\s+/g, ' ')); }
