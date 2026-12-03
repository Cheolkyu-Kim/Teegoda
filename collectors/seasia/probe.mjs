// 골프딕 api 서브도메인 robots.txt 전문과 골프장 페이지에서 courseId 를 얻는 방법 확인(읽기만).
const r = await fetch('https://api.golfdigg.com/robots.txt'); console.log((await r.text()).split('\n').filter((l) => l && !l.startsWith('#')).join('\n'));
const h = await (await fetch('https://golfdigg.com/en/courses/nikanti-golf-club')).text();
const m = h.match(/\/courses\/nikanti-golf-club[^]{0,0}/); console.log('id near slot', (h.match(/courseId[^0-9a-f]{1,12}([0-9a-f]{24})/) || [])[1], (h.match(/"id[^0-9a-f]{1,12}([0-9a-f]{24})[^{}]{0,200}nikanti/i) || [])[1]);
