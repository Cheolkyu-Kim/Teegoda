// 골프랜드 목록의 티업일 칸이 찾는 날짜와 같은지 봅니다.
// 칸은 "12/31(목)"처럼 나오는데 1~9월은 월 앞의 0이 없어요("1/09(토)"). 글자로 비교하면 1~9월이 모두 빠져서 숫자로 비교합니다.
// (2026-12-26: 1월 날짜가 한 건도 안 들어온 원인)
export function sameDay(cell, date) {
  const m = String(cell || '').match(/^\s*(\d{1,2})\/(\d{1,2})(?!\d)/);
  if (!m) return false;
  const [, mm, dd] = date.split('-').map(Number);
  return Number(m[1]) === mm && Number(m[2]) === dd;
}
