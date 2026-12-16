// 9홀(하프) 플랜 판별 회귀 테스트: 하프는 최저가 비교에서 빼고, 18홀(9H×2·하프 컴페 등)은 그대로 둡니다.
// 화면(prototype/real-template.html isH9)도 같은 규칙인지 함께 확인해요.
// 실행: node tests/half.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isHalf } from '../scripts/half.mjs';

const half = [
  { planJa: '【コース当日案内】薄暮ハーフプレー★備考必読', round: '0.5R' }, // 다이다카라즈카 (사용자 제보 2026-12-16)
  { planJa: '[0.5R]午後ハーフ日没了承・割増なし(土日)※要備考', round: '1R' }, // 웨스트원즈 (GORA 가 1R 로 내보냄)
  { planJa: '平日セルフ(9H×1回)☆2B割増なし', round: '1R' },
  { planJa: '9H+α・2B割増なし・前金・日没了承', round: '1R' },
  { planJa: '☆平日セルフ☆ハーフ(6H)', round: '1R' },
  { planJa: '【初心者応援9ホールプラン】★ゴルフマナー動画視聴あり★' }, // 아코디아
  { planJa: '午後9ホールセルフ・送迎無しプラン $75' }, // GORA 해외
  { layout: '9홀' }, // 바이골프·티업
  { plan: '9홀 평일 오후 · 캐디 포함 · 카트 포함' }, // 골페이스
  { plan: '9홀 · 2인 1카트 · 이 시간 범위 안에서 티오프' }, // 골프세이버스
];
const full = [
  { planJa: '[イマスグ]宝塚西宮/指定昼食付★*', round: '1R' },
  { planJa: '平日 18H(9H×2セルフ)', round: '1R' },
  { planJa: '【割増なし】亀の子9H×西9H/日没承諾*', round: '1R' },
  { planJa: 'OLD9H×2周スルー食事なし', round: '1R' },
  { planJa: '平日セルフ(9H×2回)☆2B割増なし', round: '1R' },
  { planJa: 'カートナビ付セルフ/2B割増あり/指定昼食付/ハーフ休憩あり' },
  { planJa: 'うんまいもの杯コンペ/1Rスルー/前半9H集計*', round: '1R' },
  { planJa: '今年もありがとうハーフコンペ☆昼食付※参加費無料', round: '1R' },
  { planJa: '[お得]1泊1R3食付戸建★希望者前日0.5Rサービス付', round: '1R' },
  { planJa: '休日アメリカンセルフ★追加0.5R無料★2B保証割増なし', round: '1R' },
  { planJa: '平日★NEW18H+OLD9H/27H制覇・昼食付', round: '1R' },
  { plan: '[2인 할증 없음]< 주말·공휴일 18홀(9홀2바퀴)> 셀프' },
  { layout: '9홀×2' },
];
for (const o of half) assert.equal(isHalf(o), true, `하프여야 함: ${JSON.stringify(o)}`);
for (const o of full) assert.equal(isHalf(o), false, `18홀이어야 함: ${JSON.stringify(o)}`);

// 화면 쪽 isH9 를 템플릿에서 꺼내 같은 답을 내는지 봅니다.
const html = readFileSync(new URL('../prototype/real-template.html', import.meta.url), 'utf8');
const src = html.match(/const H9A=.*\n const isH9=.*|const H9A=[^\n]*\nconst isH9=[^\n]*/)[0];
const isH9 = new Function(`${src}; return isH9;`)();
for (const o of [...half, ...full]) assert.equal(isH9(o), isHalf(o), `화면 규칙이 다름: ${JSON.stringify(o)}`);
console.log(`하프 ${half.length}건 · 18홀 ${full.length}건 통과 (화면 규칙 동일)`);
