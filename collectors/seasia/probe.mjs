// 골프딕 골프장 페이지에서 이 골프장 자신의 id 가 어떤 모양으로 들어 있는지 확인(읽기만).
const h = (await (await fetch('https://golfdigg.com/en/courses/nikanti-golf-club')).text()).replace(/\\"/g, '"');
for (const k of ['5b751218ef0ac89893d04186', '"slugUrl":"nikanti', 'courseId', '"course":{']) {
  let i = -1, n = 0; while ((i = h.indexOf(k, i + 1)) >= 0 && n < 3) { console.log(`--- ${k} @${i}:`, h.slice(Math.max(0, i - 250), i + 350).replace(/\s+/g, ' ')); n++; }
}
