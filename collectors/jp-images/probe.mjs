// 라쿠텐 GORA 큰 사진(img/c0/001.jpg) 확인: 없는 골프장은 어떤 응답인지, 다른 사이트에서 불러도 되는지(로그만, 저장 없음).
// 사용: 출처 구조 확인(probe.yml) 워크플로에서 source=jp-images
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const id of ['110063', '470019', '130001']) for (const q of ['', '?impolicy=golf_ui_general&imwidth=640']) for (const ref of [null, 'https://teegoda.com/']) {
  await sleep(500);
  const r = await fetch(`https://image.gora.golf.rakuten.co.jp/img/golf/${id}/img/c0/001.jpg${q}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1)', ...(ref ? { Referer: ref } : {}) } });
  const b = Buffer.from(await r.arrayBuffer());
  console.log(id, q ? 'w640' : 'full', ref ? 'ref' : 'noref', r.status, r.headers.get('content-type'), b.length);
}
