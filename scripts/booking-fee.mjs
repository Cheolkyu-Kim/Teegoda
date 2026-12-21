// 예약처가 결제 단계에서 따로 받는 수수료(서비스 요금·예약 수수료)를 가격에 더합니다(사용자 요청 2026-12-21: 바이골프 결제 화면 Service fee).
// 확인한 금액은 collectors/fees/booking-fees.json 에 둡니다. 수수료가 붙는 상품인데 금액을 모르면 fx:1 표시를 남겨
// 옵션에는 보여 주되 최저가·평소가·할인·순위 계산에서는 뺍니다(숙박객 전용·9홀 하프와 같은 방식, 추측해서 더하지 않음).
import { readFileSync } from 'node:fs';

export const BOOKING_FEES = (() => {
  try { return JSON.parse(readFileSync(new URL('../collectors/fees/booking-fees.json', import.meta.url), 'utf8')); } catch { return {}; }
})();

// 바이골프: 현장 결제 상품만 서비스 수수료가 붙어요. 돌려주는 값: null(수수료 없음) | { fee, cur } | { unknown: true }
// 일본의 '현장 현금 결제'(목록 예약 버튼 data-is-fee=1, 수집기 isFee)는 바이골프 화면에 수수료가 없어요(2026-12-21 확인).
// 예전 원본에는 isFee 가 없어서, 일본에서 보증금 없는 현장 결제 상품을 같은 종류로 봅니다(일본 보증금 상품은 수수료 2,000엔 확인).
export function baigolfFee(r, table = BOOKING_FEES) {
  if (!r.payOnSite) return null;
  if (r.isFee === true || (r.isFee == null && r.country === 'JP' && !r.deposit)) return null;
  const f = table.baigolf?.courses?.[r.courseId];
  if (f && f.cur === r.currency && f.fee > 0) return { fee: f.fee, cur: f.cur };
  return { unknown: true };
}

// 예약 칸 메모에 붙이는 수수료 문구(1인)
export const feeNote = (f) => (f?.unknown ? '서비스 수수료 별도(금액 확인 중) · 최저가 비교 제외' : f ? `서비스 수수료 1인 ${f.cur} ${f.fee.toLocaleString('en-US')} 포함` : '');
