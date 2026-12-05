// 바이골프 검색창 자동완성(api.php KEYWORD_SEARCH)과 지역 목록 조회로 중국 성(省) 번호를 찾고, 한 성의 목록을 시험으로 읽습니다. 공개 조회만 씁니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = await (await fetch(`${B}/templates/js/search.js?version=202612`, { headers: H })).text();
for (const k of ['KEYWORD_SEARCH', 'area_tab_nav', 'region_select', '$.ajax', '$.get', '$.post']) { let i = -1, n = 0; while ((i = js.indexOf(k, i + 1)) >= 0 && n++ < 3) console.log('JSCTX', k, js.slice(Math.max(0, i - 300), i + 700).replace(/\s+/g, ' ')); }
