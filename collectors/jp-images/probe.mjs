// 라쿠텐 GORA 큰 대표 사진(img/c0/001.jpg)이 있는 골프장이 얼마나 되는지 표본으로 셉니다(로그만, 저장 없음).
// 사용: 출처 구조 확인(probe.yml) 워크플로에서 source=jp-images
const ids = '470009 60015 80083 80040 90061 90027 90117 100010 110042 120118 120060 120026 150044 190036 200009 210047 220007 220016 240036 250028 260006 280133 280082 280106 290007 320005 340010 350026 380009 400025 430006 440002 470011 120017 110031 190004 250035 390003 520482 520065'.split(' ');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0;
for (const id of ids) {
  await sleep(600);
  const r = await fetch(`https://image.gora.golf.rakuten.co.jp/img/golf/${id}/img/c0/001.jpg?impolicy=golf_ui_general&imwidth=640`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1)', Referer: 'https://teegoda.com/' } });
  if (r.ok && /image/.test(r.headers.get('content-type') || '')) ok++; else console.log('없음', id, r.status);
}
console.log(`큰 사진 있음 ${ok}/${ids.length}`);
const h = await (await fetch('https://teegoda.com/', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1)' } })).text();
console.log('라이브 화면에 큰 사진 코드:', h.includes('goraHi'));
