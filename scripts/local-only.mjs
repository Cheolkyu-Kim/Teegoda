// 현지 주민·회원만 쓸 수 있는 요금 거르기. 티고다 손님은 한국인(외국인)이라 외국인이 예약할 수 있는 요금만 비교합니다.
// 일본 플랜: 県民·市民·府民 등 한정, 国内在住者 전용, 회원·조합원 한정은 뺍니다. 国外在住者 전용(외국인 플랜)은 남깁니다.
// '○○県民特典付'처럼 주민에게 덤만 주는 플랜(한정이 아님)은 누구나 예약할 수 있어 남깁니다.
export const localOnlyPlan = (name = '') => {
  const s = (name || '').normalize('NFKC');
  if (/国外在住|海外在住|訪日|インバウンド|inbound|non-?\s?residents?|foreign/i.test(s)) return false;
  // 영어로만 적힌 일본 거주자·일본인 전용(예: 'Japan Residents Only', 'Residents In Japan', 'Japanese only'). 2026-12-22 라쿠텐 5곳에서 새어 나왔어요.
  if (/japan(ese)?\s+residents?|residents?\s+(in|of)\s+japan|residents?\s+only|(living|live)\s+in\s+japan|japanese\s+only/i.test(s)) return true;
  if (/会員限定|メンバー限定|組合員/.test(s)) return true;
  const resident = /[県市町村道府都区]民|在住|在勤|住民/.test(s);
  if (!resident) return false;
  return !(/特典付/.test(s) && !/限定|専用|割|優待|感謝/.test(s));
};
