// 골프딕 전체 골프장 페이지 HTML 에서 골프장 id·이름·slug 를 읽을 수 있는지 확인(읽기만).
const h = (await (await fetch('https://golfdigg.com/en/allCourse')).text()).replace(/\\"/g, '"');
const i = h.indexOf('slugUrl'); console.log('len', h.length, 'slugUrl at', i);
console.log(h.slice(Math.max(0, i - 700), i + 500));
const rows = [...h.matchAll(/"id":"([0-9a-f]{24})","title":"([^"]+)"[^{}]*?"slugUrl":"([^"]+)"/g)];
console.log('rows', rows.length, rows.slice(0, 5).map((m) => m.slice(1).join(' | ')).join('\n'));
