// 9홀(하프) 플랜 판별. 모든 예약처 공통 기준이에요(사용자 요청 2026-12-16: 하프가 최저가로 나오면 안 됨).
// 하프 플랜은 옵션에는 그대로 두고(h9:1 표시), 최저가·기간 최저·평소가·할인 계산에서는 18홀과 섞지 않습니다.
// - 라쿠텐 GORA round '0.5R' = 하프. 단 GORA 가 '1R' 로 내보내도 플랜 이름이 하프면 하프로 봐요(예: '[0.5R]午後ハーフ' 가 1R 로 옴).
// - 이름에 ハーフ·하프·half·0.5R·9H·9ホール·9홀이 있어도 18홀 표시(18H·1R·9H×2·2周·OUT9H×IN9H)나
//   하프 컴페(ハーフコンペ·9H集計: 18홀 돌고 9홀 점수만 집계)·전날 하프 서비스(前日ハーフ)·추가 0.5R 무료·ハーフ休憩(중간 휴식)는 18홀로 둡니다.
// 화면(prototype/real-template.html isH9)에도 같은 규칙이 있어요. 하나를 고치면 둘 다 고쳐요.
export const HALF_RE = /0\.5\s*R|ハ[ーｰ-]フ(?!休憩|後|スルー)|하프(?!\s*(?:중간\s*)?휴식)|\bhalf\b|9\s*(?:H|ホール|홀)/i;
export const FULL_RE = /18\s*(?:H|ホール|홀)|\b1\s*R\b|1ラウンド|27\s*(?:H|ホール|홀)|9\s*(?:H|ホール|홀)?\s*[×xX*]\s*(?:2|\S{0,4}9\s*H)|2\s*(?:回|周|회|바퀴)|コンペ|컴페|集計|前日|前泊|追加|ハ[ーｰ-]フ休憩|1\.5\s*R|\b2R\b/i;
export const isHalf = (o) => {
  if (!o) return false;
  if (o.round === '0.5R') return true;
  if (/^(1\.5|2)R$/.test(o.round || '')) return false;
  if (/9\s*홀(?!\s*[×xX*]\s*2)/.test(o.layout || '')) return true;
  const t = [o.planJa || o.plan || '', o.planJa ? '' : o.note || ''].join(' ');
  return HALF_RE.test(t) && !FULL_RE.test(t);
};
