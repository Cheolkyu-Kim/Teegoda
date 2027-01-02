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
// 골프투어로 파타야: 인원에 따라 다른 미팅샌딩비는 합계에 안 넣고 '인원별로 다름', 한 줄 두 비용은 나누기
{ const t = '불포함\n■ 미팅샌딩비 (4인이상 출발/1인당/$60) 단,4인 미만시 총$240 현지지불 해주세요\n■ 캐디피(18홀/1인/400바트) & 캐디팁(18홀/1인/400바트)'; assert.deepEqual(f(t), ['caddie:400:THB:round:18', 'tip:400:THB:round:18']); assert.deepEqual(parseLocalFees(t).unpriced, ['transfer']); }
// 인원별 송영비·추가 라운드·9홀 추가는 기본 비용이 아니에요
for (const l of ['미팅/샌딩 차량비 : 4인 진행 시 1인 $50씩 현지지불(3인 시 $70/인, 2인 시 $100/인)', '2인~3인 출발 송영차량 1인 30,000원', '* 평일 - 1인당 22,000원 추가 ( 그린피 + 카트피 )', '● 9홀 추가 1인금액- 평일 4,200엔']) assert.equal(parseLocalFees('불포함사항\n' + l).fees.length, 0, l);
// 온라인투어: 불포함 요약표엔 없고 상세에만 '캐디피 : 300~400바트/18홀/1인' → 화면 전체에서 찾아요(범위는 높은 쪽)
assert.deepEqual(f('포함/불포함 내역\n불포함\n가이드/기사 경비\n기타 개인경비 및 매너 팁\n예약 문의\n상세\n- 캐디피 : 300~400바트/18홀/1인\n- 전동카트 : 600~800바트/18홀/1인\n- 캐디팁 : 400바트/18홀/1인'), ['caddie:400:THB:round:18', 'cart:800:THB:round:18', 'tip:400:THB:round:18']);
// 골프투어로: '불포함' 제목이 없어도 비용 줄은 읽어요
assert.deepEqual(f('■ 왕복항공료 +유류,TAX\n■ 캐디피(18홀/1인/400바트) & 캐디팁(18홀/1인/400바트)'), ['caddie:400:THB:round:18', 'tip:400:THB:round:18']);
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
// 그린피가 들어간 줄(추가 라운드 요금), '(… 포함)' 설명 줄은 현지 비용이 아니에요
assert.equal(parseLocalFees('불포함사항\n- 평일 2,750엔  / 주말 및 연휴 6,950엔 ( 1인당 그린피+카트피 포함)').fees.length, 0);
assert.deepEqual(f('불포함\n- 캐디팁 불포함 ($20/18홀/1인)'), ['tip:20:USD:round:18']);
// '골프 리조트(108홀)'은 라운드 수가 아니에요
assert.equal(roundsOf('치앙마이 골프 5일# 가싼레가시+파노라마C.C 2색 라운드# 골프 리조트(108홀)'), null);
assert.equal(roundsOf('[방콕] 아유타야 프리미엄 다색 골프 / 1일 36홀 / 국내 유일 카트피 포함!'), null); // 하루 홀 수는 라운드 합계가 아님
// 라운드 수를 모르면 18홀마다 원화만
assert.equal(localTotal(parseLocalFees('불포함사항\n■ 캐디피 : 400바트/18홀/1인\n■ 캐디팁 : 250바트/18홀/1인'), null, fx).per18, 27000);
console.log('localfee 2 ok');
// 1인 금액인지 안 적힌 캐디피는 버리지 않고 '일부 미확인'으로 남겨요(합계를 낮게 보이지 않게)
{ const p = parseLocalFees('불포함사항\n■ 미팅샌딩비 1인 $20\n■ 캐디피 : 400바트/18홀'); assert.deepEqual(p.unpriced, ['caddie']); assert.equal(localTotal(p, { rounds: 3, holes: 18 }, fx).state, 'partial'); }
console.log('localfee 3 ok');
// 일차별 일정표에서 라운드 수 세기 (골프투어로 아유타야, 2027-01-01)
assert.deepEqual(roundsOf('[방콕] 아유타야 프리미엄 다색 골프 / 1일 36홀', '대표 일정 (3박 5일)\n1일차\t인천 → 방콕\n[18:05] 출발\n2일차\t방콕\n조식 후 골프장 이동 ▶ 아유타야/노턴랑싯/방사이CC 중 1곳 36홀 라운딩\n3일차\t방콕\n조식 후 골프장 이동 ▶ 아유타야/노턴랑싯/방사이CC 중 1곳 36홀 라운딩\n4일차\t방콕\n체크아웃 ▶ 중 1곳 36홀 라운딩 [23:55] 출발\n5일차\t인천\n도착'), { rounds: 6, holes: 18, from: 'days' });
assert.equal(roundsOf('골프 5일', '1일차 출발\n2일차 관광'), null);
console.log('localfee 4 ok');
{ const { parseFees2 } = await import('../collectors/packages/localfee.mjs');
  const a = parseFees2('', ['미팅/샌딩비용(공항 → 골프장 → 공항) : 4인 기준 - $50/1인', '캐디피 + 캐디팁 +카트피']);
  assert.deepEqual(a.fees.map((f) => [f.kind, f.n, f.cur]), [['transfer', 50, 'USD']]); assert.deepEqual(a.unpriced.sort(), ['caddie', 'cart', 'tip']);
  const b = parseFees2('', ['[카트피] 9홀-450바트/인, 18홀-900바트/인', '[캐디팁] 9홀-200바트/인, 18홀-300바트/인', '클럽 중식 약$10~15(1식)']);
  assert.deepEqual(b.fees.map((f) => [f.kind, f.n]), [['cart', 900], ['tip', 300]]);
  const c = parseFees2('', ['캐디피+ 카트피 $50 (2인1카트, 1인1캐디) / 캐디팁 $20', '기사 경비 (4인기준 1인/전일정/$50)']);
  assert.deepEqual(c.fees.map((f) => [f.kind, f.n, f.per]).sort(), [['caddie+cart', 50, 'round'], ['guide', 50, 'trip'], ['tip', 20, 'round']]);
  console.log('parseFees2 ok'); }
{ const { parseFees2 } = await import('../collectors/packages/localfee.mjs');
  const d = parseFees2('', ['[캐디피]', 'ㅇ 1인당 전일정 $90', '홀수인원 라운드시 싱글카트피 $20/인당', '캐디팁 / 매너팁']);
  assert.deepEqual(d.fees.map((f) => [f.kind, f.n, f.per]), [['caddie', 90, 'trip']]); assert.deepEqual(d.unpriced, ['tip']);
  const e = parseFees2('', ['캐디피 $30+카트피 $20 =$50/인(18홀) *3회 라운딩 = $150']);
  assert.deepEqual(e.fees.map((f) => [f.kind, f.n, f.per]), [['caddie+cart', 50, 'round']]);
  console.log('parseFees2 2 ok'); }

// 한진관광: 가격 아래 안내문 속 [불포함 사항]은 건너뛰고 진짜 불포함 표를 읽어요(2027-01-02 화면)
{ const r = parseLocalFees('상품가격\n1,290,000원\n기타 추가 요금은 아래 [불포함 사항]을 확인해 주시기 바랍니다.\n포함/불포함/추가경비 정보\n포함사항\nO\n포함\n왕복항공료\n포함\n일정표 상 명시된 식사\n포함\n그린피/카트비 포함\n불포함 사항\nX\n불포함\n캐디피 : 1인 400바트/18홀\n불포함\n개인 경비 및 매너팁\n추가경비\n');
  assert.ok(r && r.fromSection && /캐디피/.test(r.section), r && r.section); assert.deepEqual(r.fees.map((x) => [x.kind, x.n, x.cur].join(':')), ['caddie:400:THB']); }
