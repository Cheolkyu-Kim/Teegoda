// 바이골프 검색창의 국가·성 목록(PROVINCES_JSON)을 읽어 중국 성 번호를 찾고, 한 성의 목록을 시험으로 읽습니다. 공개 화면만 씁니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const h = await (await fetch(`${B}/list_c.php?lan=ko_kr`, { headers: H })).text();
const i = h.indexOf('PROVINCES_JSON');
console.log('RAW', h.slice(i, i + 3000).replace(/\s+/g, ' '));
const m = h.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]|\{[\s\S]*?\});\s*(?:var|<\/script>|\n)/);
if (m) { try { const j = JSON.parse(m[1]); const arr = Array.isArray(j) ? j : Object.values(j); for (const c of arr) console.log('AREA', JSON.stringify(c).slice(0, 1500)); } catch (e) { console.log('PARSEERR', e.message, m[1].slice(0, 300)); } }
