// 바이골프 골프장의 나라. 바이골프는 해외 골프장 가격도 위안화(CNY)로만 올릴 때가 있어, 통화만 보고 나라를 정하면 호주·뉴질랜드·베트남
// 골프장이 '중국'에 들어갑니다(2026-12-22 본빌·무리와이·스톤 하이랜드 등 12곳). 지역 이름과 같은 골프장의 다른 티타임으로 바로잡아요.
const REGION = [
  [/뉴\s?사우스\s?웨일|퀸즐랜드|퀸즈랜드|빅토리아\s?주|태즈메이니아|서호주|웨스턴\s?오스트레일리아|남호주|사우스\s?오스트레일리아/, 'AU'],
  [/오클랜드|와이카토|뉴질랜드/, 'NZ'],
  [/박장/, 'VN'],
];
export const regionCountry = (region) => (REGION.find(([re]) => re.test(region || '')) || [])[1] || null;

/** rows 의 country 를 고쳐 바뀐 골프장 이름 목록을 돌려줍니다. 위안화 때문에 '중국'이 된 행만 건드려요. */
export function fixBgCountry(rows) {
  const known = new Map();
  for (const r of rows) if (r.source === 'baigolf' && r.country && r.country !== 'CN' && r.currency !== 'CNY') known.set(r.courseId, r.country);
  const fixed = new Set();
  for (const r of rows) {
    if (r.source !== 'baigolf' || r.country !== 'CN') continue;
    const cc = regionCountry(r.region) || known.get(r.courseId);
    if (cc) { r.country = cc; fixed.add(r.courseName); }
  }
  return [...fixed];
}
