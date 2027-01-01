// 마이투어(maitour.co.kr) 태국 치앙마이·치앙라이 수집기. 한국 여행사이고 '요금 비교' 화면이 날짜별 1인 요금을 JSON 으로 공개합니다.
// 화면 안내: '4인 라운딩 기준 1인, 그린피·캐디피·카트피 포함, 차량·캐디팁 별도', 금액은 예약 화면의 원화. 예약 신청 뒤 확정.
// robots.txt 는 일반 로봇을 허용하고, 약관(agreement)의 금지는 회사에 지적재산권이 있는 글·사진의 영리 복제예요(2027-01-01 확인). 글·사진은 가져오지 않습니다.
// 사용법: node collectors/maitour/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, Blocked } from '../agency/common.mjs';

const B = 'https://www.maitour.co.kr';
export function rowsOf(j, date) {
  if (j?.status !== 'priced' || j.date !== date || j.currency !== 'KRW') return [];
  return (j.items || []).filter((x) => x.date === date && x.holes === 18 && x.KRW > 0 && /주간/.test(x.name || '') && /그린피/.test(x.conditions || '')).map((x) => ({
    country: 'TH', courseId: x.product_id, courseName: x.name.replace(/\s*주간\s*18홀\s*$/, '').trim(), area: /^치앙라이/.test(x.name) ? 'Chiang Rai' : 'Chiang Mai',
    price: x.KRW, cur: 'KRW', holes: 18, party: 4, caddie: /캐디피.*포함/.test(x.conditions), cart: /카트피?.*포함/.test(x.conditions), includes: x.conditions, reserveUrl: x.quote_url || x.url,
  }));
}
async function main() {
  const dates = datesArg(), got = new Map();
  try {
    for (const d of dates) {
      const t = await page(`${B}/maitour-prices.php?group=golf&date=${d}&holes=18&format=json`, { gap: 1500 });
      let j = null; try { j = JSON.parse(t); } catch { /* 점검 화면 등 */ }
      got.set(d, rowsOf(j, d));
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`마이투어 수집 중단: ${e.message}`); }
  await save('maitour', dates, (d) => got.get(d) || []);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
