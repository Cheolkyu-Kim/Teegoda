// 골프딕 api 서브도메인 robots.txt 전문과 골프장 페이지에서 courseId 를 얻는 방법 확인(읽기만).
const r = await fetch('https://api.golfdigg.com/robots.txt'); console.log((await r.text()).slice(0, 3000));
const h = await (await fetch('https://golfdigg.com/en/courses/nikanti-golf-club')).text();
console.log('course page ids', [...new Set(h.match(/[0-9a-f]{24}/g) || [])].slice(0, 5), (h.match(/"courseId":"([0-9a-f]{24})"/) || [])[1], h.length);
