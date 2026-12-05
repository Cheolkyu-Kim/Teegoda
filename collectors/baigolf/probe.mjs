// 바이골프 검색이 쓰는 나라·지역 번호(s_id)를 찾습니다. 공개 화면만 읽습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const B = 'https://www.baigolf.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const u of ['/', '/list_c.php?lan=ko_kr', '/course_list.php']) {
  await sleep(2000);
  try {
    const h = await (await fetch(B + u, { headers: H })).text();
    console.log('PAGE', u, h.length);
    const ids = [...h.matchAll(/s_id=(\d+)[^"'<>]{0,80}["'][^>]*>([^<]{1,30})</g)].map((m) => `${m[1]}=${m[2].trim()}`);
    console.log('SID', JSON.stringify([...new Set(ids)].slice(0, 80)));
    const ids2 = [...h.matchAll(/(?:data-id|data-sid|value)="(\d{3,5})"[^>]*>\s*([^<]{1,20})</g)].map((m) => `${m[1]}=${m[2].trim()}`);
    console.log('VAL', JSON.stringify([...new Set(ids2)].slice(0, 80)));
    for (const kw of ['7187', '7247', '中国', '중국', 'provinces']) { const i = h.indexOf(kw); if (i >= 0) console.log('CTX', kw, h.slice(Math.max(0, i - 400), i + 600).replace(/\s+/g, ' ')); }
  } catch (e) { console.log('ERR', u, e.message); }
}
