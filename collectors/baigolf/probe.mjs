// 바이골프 검색창 지역 목록(PROVINCES_JSON)에 태국이 어디 있는지 확인(로그만)
const B = 'https://www.baigolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const h = await (await fetch(`${B}/list_c.php?lan=ko_kr`, { headers: H })).text();
const pj = JSON.parse(h.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]);/)[1]);
for (const a of pj) console.log('AREA', JSON.stringify({ ...a, area_list: undefined }), 'n=', (a.area_list || []).length, JSON.stringify((a.area_list || [])[0]));
for (const k of ['7187', '태국', '방콕', '7247']) { let i = -1, n = 0; while ((i = h.indexOf(k, i + 1)) >= 0 && n++ < 3) console.log('HIT', k, h.slice(Math.max(0, i - 250), i + 250).replace(/\s+/g, ' ')); }
for (const m of h.matchAll(/(var|const|let)\s+([A-Z_]{4,})\s*=/g)) console.log('VAR', m[2]);
