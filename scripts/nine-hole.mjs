// 9홀 코스(코스 자체가 9홀뿐인 골프장) 처리. 2026-12-24 확인: 키리나라(골프딕 holes 9, 골프T course_holes 9)처럼
// 9홀 코스인데 몇 홀 가격인지 안 알려 주는 예약처(골프T·골프딕·골프부킹)의 가격이 지역 최저가로 나왔어요.
// - 골프장: '9홀 코스' 표시(c.h9c = 1).
// - 가격: 예약처가 18홀(2바퀴)이라고 밝힌 가격(바이골프 '18홀'·'9홀 2라운드', 골프세이버스 '18 Holes', 플랜 이름의 18홀)은 그대로 비교하고,
//   홀 수를 안 밝힌 가격은 hu:1 로 옵션에만 두고 최저가·평소가·할인 계산에서 뺍니다(9홀 하프·늦은 티타임과 같은 방식).
// 9홀 하프 플랜(h9)과는 다릅니다. h9 는 '9홀만 치는 가격'이라고 확인된 것, hu 는 '18홀인지 모르는 것'이에요.
export const NO_ROUND_SITES = new Set(['골프T', '골프딕', '골프부킹']);
export const FULL18_RE = /18\s*(?:홀|H\b|holes?|ホール)|2\s*(?:라운드|바퀴|회|周|回)|9\s*(?:홀|H)\s*[×xX*]\s*2/i;
const said18 = (o) => FULL18_RE.test([o.plan, o.planJa, o.note, o.layout].filter(Boolean).join(' '));

// listed = 확인표(collectors/geo/course-kind.json h9course)에 있는지. 예약처가 준 코스 홀 수는 가격마다 lh 로 붙어 와요.
export function markNine(c, listed = false) {
  const nine = listed || c.offers.some((o) => o.lh === 9);
  for (const o of c.offers) {
    delete o.lh;
    if (nine && c.country !== 'KR' && c.country !== 'JP' && NO_ROUND_SITES.has(o.site) && !said18(o)) o.hu = 1; else delete o.hu;
  }
  if (nine) c.h9c = 1; else delete c.h9c;
  return nine;
}
