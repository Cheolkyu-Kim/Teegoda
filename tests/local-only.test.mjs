// 일본 거주자·일본인·회원 전용 플랜은 빼고, 외국인도 되는 플랜은 남겨요. 실행: node tests/local-only.test.mjs
import assert from 'node:assert/strict';
import { localOnlyPlan } from '../scripts/local-only.mjs';
for (const n of ['セルフ　※Residents In Japan', 'お得！2B保証割増無☆昼食付☆Japan Residents Only', '☆土曜日曜・祝日セルフ（Japanese　only）', '完全セルフデー《Japanese　only》', 'マンスリーカップ（Japaneseonly）', '静岡県民優待', '国内在住者限定', '会員限定プラン'])
  assert.equal(localOnlyPlan(n), true, n);
for (const n of ['[Inbound Plan] Weekday AM Through', '国外在住者専用', 'Non-residents of Japan only', '県民特典付プラン', '平日セルフ 昼食付', 'Foreign visitors welcome', ''])
  assert.equal(localOnlyPlan(n), false, n);
console.log('local-only: ok');
