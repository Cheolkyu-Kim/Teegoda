import test from 'node:test';
import assert from 'node:assert/strict';
import { incLabel, basisLine } from '../scripts/seo-pages.mjs';

// 세금 포함은 확인된 곳(태국 골프딕, 일본)에만 적어요(2026-12-25).
test('세금 포함 문구는 확인된 예약처에만', () => {
  assert.equal(basisLine('TH'), '캐디·카트·결제 수수료를 더한 1인 총액이에요(캐디 팁 별도).');
  assert.ok(!/세금/.test(basisLine('VN')));
  assert.equal(incLabel({ site: '골프딕', tot: 1, ci: 1, ki: 1 }, 'TH'), '캐디·카트 포함 · 세금 포함');
  assert.equal(incLabel({ site: '골프T', tot: 1, xc: 300, xk: 400 }, 'TH'), '캐디·카트 포함 · 결제 때 추가 금액 없음');
  assert.equal(incLabel({ site: '골프T', tot: 1, xc: 300, xk: 400 }, 'VN'), '캐디·카트 포함');
  assert.equal(incLabel({ site: '골프부킹', tot: 1, ci: 1, ki: 1 }, 'VN'), '캐디·카트 포함');
  assert.equal(incLabel({ site: '골프딕', tot: 1, ci: 1, ki: 1 }, 'VN'), '캐디·카트 포함');
  assert.match(incLabel({ site: '라쿠텐 GORA', ci: 1 }, 'JP'), /세금 포함/);
});
