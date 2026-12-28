// 유튜브 후기 검색 회귀 테스트: 검색어 순서(한국어→영어→일본어), 미리 채우기 순서(베트남·태국 먼저), 한도·캐시 동작.
// 실행: node tests/reviews-yt.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.env.REVIEWS_DIR = mkdtempSync(path.join(tmpdir(), 'rv-'));
process.env.YOUTUBE_API_KEY = 'test';
process.env.YT_DAILY_SEARCH = '5';
process.env.YT_RESERVE = '1';
let searches = [];
globalThis.fetch = async (u) => {
  u = new URL(u);
  if (u.pathname.endsWith('/search')) {
    searches.push(u.searchParams.get('q'));
    assert.ok(u.searchParams.get('publishedAfter'), '최근 영상만');
    const q = u.searchParams.get('q');
    const items = q.includes('Nikanti') ? [1, 2, 3].map((i) => ({ id: { videoId: `n${i}` }, snippet: { title: `Nikanti Golf Club round ${i}`, channelTitle: 'c', publishedAt: '2025-03-01T00:00:00Z' } })) : [{ id: { videoId: 'x' }, snippet: { title: '아무 영상', channelTitle: 'c' } }];
    return { ok: true, status: 200, json: async () => ({ items }) };
  }
  return { ok: true, status: 200, json: async () => ({ items: [] }) };
};
const m = await import('../server/reviews.mjs');

assert.deepEqual(m.ytQueries({ name: '니칸티 골프 클럽', en: 'Nikanti Golf Club', country: 'TH' }).map((x) => x.lang), ['ko', 'en', 'th', 'ja', 'zh-Hans']);
assert.deepEqual(m.ytQueries({ name: '가', en: 'Golf Club', country: 'TH' }).length, 1, '영어 핵심어가 없으면 영어 검색 안 함');
assert.equal(m.ytQueries({ name: 'a', en: 'Abc', ja: 'あいう', country: 'JP' }).length, 3);

const q = m.prefillQueue([{ name: 'k', country: 'KR', offerCount: 99 }, { name: 'a', country: 'AU', offerCount: 9 }, { name: 't', country: 'TH', offerCount: 5 }, { name: 'v2', country: 'VN', offerCount: 1 }, { name: 'v1', country: 'VN', offerCount: 7 }]);
assert.deepEqual(q.map((c) => c.name), ['v1', 'v2', 't', 'a', 'k']);

// 한국어로 못 찾으면 영어로 찾고, 찾은 뒤엔 캐시에서 답함
let r = await m.reviews({ name: '니칸티 골프 클럽', en: 'Nikanti Golf Club', country: 'TH' });
assert.equal(r.yt.length, 3); assert.equal(searches.length, 2); assert.equal(r.yt[0].date, '2025-03-01');
r = await m.reviews({ name: '니칸티 골프 클럽', en: 'Nikanti Golf Club', country: 'TH' });
assert.equal(searches.length, 2, '캐시');

// 미리 채우기는 이용자 몫(1회)을 남기고 멈춤: 한도 5, 이미 2회 사용 → 2곳(검색 2회)까지
m.setCourses([{ name: '없는곳1', country: 'VN' }, { name: '없는곳2', country: 'VN' }, { name: '없는곳3', country: 'VN' }, { name: '없는곳4', country: 'TH' }]);
for (let i = 0; i < 6; i++) await m.prefillOne();
assert.equal(searches.length, 4);
const st = m.ytStats();
assert.equal(st.byCountry.VN.courses, 3); assert.equal(st.byCountry.VN.checked, 2); assert.equal(st.byCountry.VN.withVideos, 0);
assert.equal(st.searchesUsed, 4);
console.log('reviews-yt ok');

// 한도가 바닥나면 이용자 요청도 검색하지 않고, '영상 없음'으로 저장하지도 않음
for (let i = 0; i < 3; i++) await m.prefillOne();
assert.equal(m.ytLeft(), 1);
await m.reviews({ name: '없는곳3', country: 'VN' }); // 마지막 1회 사용
const before = searches.length;
const r2 = await m.reviews({ name: '처음여는곳', country: 'TH' });
assert.equal(r2.yt.length, 0); assert.equal(searches.length, before, '한도 0이면 검색 안 함');
assert.equal(m.ytStats().byCountry.TH.checked, 0, '빈 결과를 저장하지 않음');
console.log('reviews-yt quota ok');

// 해외 골프장: 한국어 → 영어 → 현지어·일본어·중국어 순서
assert.deepEqual(m.ytQueries({ name: '수완', en: 'Suwan Golf & Country Club', country: 'TH' }).map((x) => x.lang), ['ko', 'en', 'th', 'ja', 'zh-Hans']);
assert.deepEqual(m.ytQueries({ name: '가', en: 'Ba Na Hills Golf', country: 'VN' }).map((x) => x.lang), ['ko', 'en', 'vi', 'ja', 'zh-Hans']);
assert.deepEqual(m.ytQueries({ name: '가', en: 'Abc', ja: 'あ', country: 'JP' }).map((x) => x.lang), ['ko', 'ja', 'ja']);
console.log('reviews-yt langs ok');

// 제목 맞추기(12-28): 고유 단어별로(순서 무관), '& · Spa · Villas · 앤' 같은 군더더기 빼고, 베트남어 성조 표시 무시.
// 실제로 놓쳤던 영상 제목(태국·베트남 표본)으로 확인합니다.
const hit = (name, title) => m.hasCore(title, [m.coreOf(name)]);
assert.ok(hit('Royal Hills Golf Resort & Spa', 'What a Bargain!! 2 Rounds 1 Night | Royal Hills Golf Resort Review'));
assert.ok(hit('Mission Hills Kanchanaburi Golf Club', 'Mission Hills Golf Club Kanchanaburi'));
assert.ok(hit('Blue Sapphire Golf & Resort', 'Blue Sapphire Golf and Resort Kanchanaburi (Front 9)'));
assert.ok(hit('Diamond Bay Golf & Villas', 'REVIEW DIAMOND BAY GOLF & VILLAS NHA TRANG VIETNAM'));
assert.ok(hit('Vinpearl Golf Phu Quoc', 'Vinpearl Golf Phú Quốc'));
assert.ok(hit('Vinpearl Golf Leman Cu Chi', 'Vinpearl Leman Golf Cu Chi'));
assert.ok(hit('란초 찬비 리조트 앤 컨트리클럽', '란초 찬비 라운드 후기'));
assert.ok(hit('빈펄 골프 푸꾸옥', '빈펄 푸꾸옥 라운딩'));
assert.ok(hit('Mae Jo Golf Club & Resort', 'Mae Jo Golf Club (Chiang Mai)'));
assert.ok(!hit('Mae Jo Golf Club & Resort', 'Jo and Mae play golf'), '짧은 이름은 붙어 있어야 함');
assert.ok(!hit('Lake View Resort & Golf Club', 'View of the lake golf'), '짧은 이름은 붙어 있어야 함');
assert.ok(!hit('Vinpearl Golf Leman Cu Chi', 'Vinpearl Golf Nam Hoi An'), '고유 단어가 다 있어야 함');
assert.ok(!hit('Pha Sing Air Force Golf Course (Nan Golf)', 'Christmas UFO Encounters'));
assert.ok(hit('서원힐스 컨트리클럽', '서원힐스CC 라운드'));
console.log('reviews-yt title match ok');
assert.ok(!hit('Udon Golf Club & Resort', 'Udon Thani, Royal Creek Golf Course and Resort'), '짧은 이름이 도시 이름이면 다른 골프장');
assert.ok(hit('Udon Golf Club & Resort', 'Udon Golf Club round'));
assert.ok(hit('Lake View Resort & Golf Club', 'LAKE VIEW RESORT & GOLF CLUB Huahin'));
console.log('reviews-yt short name ok');
