// 바이골프 검색창이 부르는 주소(자동완성)를 찾고, 중국 지명으로 나라·성 번호를 확인합니다. 공개 화면만 읽습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9', 'X-Requested-With': 'XMLHttpRequest' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const h = await (await fetch(`${B}/list_c.php?lan=ko_kr`, { headers: H })).text();
const php = [...new Set([...h.matchAll(/([a-z_]+\.php\?[a-zA-Z_]+=[a-zA-Z_]+)/g)].map((m) => m[1]))];
console.log('PHP', JSON.stringify(php));
let i = -1, n = 0; while ((i = h.indexOf('check_course', i + 1)) >= 0 && n++ < 3) console.log('CHK', h.slice(i, i + 1500).replace(/\s+/g, ' '));
i = h.indexOf('keyup'); if (i > 0) console.log('KEYUP', h.slice(i - 200, i + 2500).replace(/\s+/g, ' '));
for (const src of [...h.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]).filter((s) => !/jquery|cdn|google|baidu/i.test(s)).slice(0, 12)) {
  try { await sleep(800); const js = await (await fetch(new URL(src, B).href, { headers: H })).text(); const m = [...new Set([...js.matchAll(/["']([a-z_]+\.php\?[^"']{0,40})["']/g)].map((x) => x[1]))]; if (m.length) console.log('JS', src, JSON.stringify(m)); } catch {}
}
