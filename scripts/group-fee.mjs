// 2인·3인 플레이 할증(1인, 세금 포함): 아코디아는 플랜 상세, 자란은 플랜 화면에서 읽어요(사용자 요청 2026-12-24).
// f2/f3 = 할증 금액(사이트가 그 인원을 고르면 1인 가격에 더함), x2/x3 = 할증은 있는데 금액을 못 읽음(그 인원일 때 최저가 비교에서 뺌),
// 2인·3인 예약을 받지 않는 플랜은 최소 인원(pmin)을 올려요.
export function groupFee(r) {
  const o = {};
  if (r.addFee2b > 0) o.f2 = r.addFee2b;
  if (r.addFee3b > 0) o.f3 = r.addFee3b;
  if (r.extra2bUnknown) o.x2 = 1;
  if (r.extra3bUnknown) o.x3 = 1;
  if (r.no2b) o.pmin = r.no3b ? 4 : 3;
  else if (r.no3b) o.pmin = 4;
  return o;
}
