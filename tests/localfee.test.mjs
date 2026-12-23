// 패키지 현지 지불 비용 읽기(불포함 사항): 실제 상세 화면 문구로 확인해요.
import assert from 'node:assert/strict';
import { parseLocalFees, roundsOf, localTotal } from '../collectors/packages/localfee.mjs';
const fx = { krw: { THB: 42, USD: 1450, CNY: 200 } };
const f = (t) => parseLocalFees(t).fees.map((x) => [x.kind, x.n, x.cur, x.per, x.holes].join(':'));
// 노랑풍선 방콕: 카트·캐디·캐디팁, 프로모션 문구는 무시
assert.deepEqual(f('포함사항\n■ 국제선 왕복 항공권, 유류할증료\n불포함사항\n■ 카트비 : 600바트/18홀/1인\n- 3~11월까지 18홀 카트 비용 지불 시 /이후 추가 라운딩 카트비 FREE\n■ 캐디피 : 400바트/18홀/1인\n■ 캐디팁 : 250바트/18홀/1인.\n■ 개인 경비'), ['cart:600:THB:round:18', 'caddie:400:THB:round:18', 'tip:250:THB:round:18']);
// 노랑풍선 클락: 싱글 카트·차량 추가(선택 비용)는 빼요
assert.deepEqual(f('불포함사항\n■ 카트피&캐디피 : $50(1인/18홀)\n■ 캐디팁 : $2~ (1인/18홀)\n● 전동카 1인 이용 시(싱글 카트피) : $30(18홀/1인)\n● 일정 외 차량 추가 시 : $120/6시간/1대'), ['caddie+cart:50:USD:round:18', 'tip:2:USD:round:18']);
// 27홀 단위, 위엔
assert.deepEqual(f('불포함사항\n■ 전동카트+캐디피 - $75/27홀/인\n■ 캐디팁 250위엔/인/27홀(2인1캐디 기준)\n● 싱글룸 이용시 - 5만원/박당'), ['caddie+cart:75:USD:round:27', 'tip:250:CNY:round:27']);
// 골프투어로 파타야: '단, 4인 미만시' 조건 떼고, 한 줄 두 비용 나누기
assert.deepEqual(f('불포함\n■ 미팅샌딩비 (4인이상 출발/1인당/$60) 단,4인 미만시 총$240 현지지불 해주세요\n■ 캐디피(18홀/1인/400바트) & 캐디팁(18홀/1인/400바트)'), ['transfer:60:USD:trip:18', 'caddie:400:THB:round:18', 'tip:400:THB:round:18']);
// '가이드불포함' 꼬리표는 불포함 사항 제목이 아니에요
assert.deepEqual(f('가이드불포함\n인솔자미동행\n포함/불포함\n■ 왕복 항공\n불포함사항\n■ 카트피&캐디피 : $50(1인/18홀)'), ['caddie+cart:50:USD:round:18']);
// 금액 없는 캐디팁 → 일부 미확인, 불포함 사항 없음 → 미확인, 골프 비용 없음 → none
const p = parseLocalFees('포함사항\t 불포함사항\n1. 항공\t1. 캐디팁 (2인 1캐디 기준)\n'); assert.deepEqual(p.unpriced, ['tip']); assert.equal(localTotal(p, { rounds: 3, holes: 18 }, fx).state, 'partial');
assert.equal(parseLocalFees('포함 사항 그린피'), null); assert.equal(localTotal(null).state, 'unknown');
assert.equal(localTotal(parseLocalFees('불포함 사항\n개인 경비 및 매너팁\n추가경비\n'), null, fx).state, 'none');
// 합계: 600+400+250바트 × 3회 × 42원 = 157,500 → 158,000
assert.equal(localTotal(parseLocalFees('불포함사항\n■ 카트비 : 600바트/18홀/1인\n■ 캐디피 : 400바트/18홀/1인\n■ 캐디팁 : 250바트/18홀/1인.'), { rounds: 3, holes: 18 }, fx).krw, 158000);
// 환율이 없으면 원화로 바꾸지 않아요(추측 금지)
assert.equal(localTotal(parseLocalFees('불포함사항\n■ 캐디피 : 400바트/18홀/1인'), { rounds: 3, holes: 18 }, { krw: {} }).state, 'unknown');
// 라운드 수
assert.deepEqual(roundsOf('[클락 5일] #18홀*3회'), { rounds: 3, holes: 18 }); assert.deepEqual(roundsOf('하롱베이 골프 5일 #54홀'), { rounds: 3, holes: 18 }); assert.equal(roundsOf('방콕 7일 무제한'), null);
console.log('localfee ok');
