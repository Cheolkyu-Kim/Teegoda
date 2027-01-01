// 블루투어(bluelao.co.kr) 라오스 수집기. 한국 여행사이고 골프 부킹 목록이 날짜를 고르면 그 날짜의 1인 요금(원)을 보여 줍니다.
// 화면 안내: '예약 요금에 그린피·카트비·캐디피가 들어 있습니다. 카트가 없는 라오CC는 카트비가 없습니다. 현장에서 따로 내는 것은 캐디팁뿐입니다.'
// robots.txt 는 일반 로봇을 허용(관리·주문·결제 경로만 막음)합니다(2027-01-01 확인).
// 사용법: node collectors/bluelao/fetch.mjs --dates "2027-01-16 2027-01-17"
import { pathToFileURL } from 'node:url';
import { page, save, datesArg, num, plain, Blocked } from '../agency/common.mjs';

const B = 'https://www.bluelao.co.kr';
const tag = (b, t) => plain((b.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1]);
export const listOf = (xml) => xml.split('<product>').slice(1).map((b) => ({ id: tag(b, 'productid'), name: tag(b, 'name'), active: /true/i.test(tag(b, 'active')), exist: /true/i.test(tag(b, 'priceexist')), price: num(tag(b, 'pricesell')) })).filter((x) => x.id && x.active && x.exist && x.price > 0);
// 옵션: [{ name:'10월~3월 18홀', min: 4 }]
export const optionsOf = (xml) => xml.split('<option>').slice(1).map((b) => ({ name: tag(b, 'name'), min: num((tag(b, 'info1').match(/(\d)\s*people/i) || [])[1]), price: num(tag(b, 'pricesell_time1')) })).filter((x) => x.name);
export function rowOf(p, opts, d) {
  const o = opts?.find((x) => x.price === p.price) || opts?.[0];
  if (opts?.length && !opts.some((x) => /18\s*홀/.test(x.name))) return null; // 18홀 상품이 아니면 뺍니다
  const walk = /노카트|워킹/.test(p.name);
  return {
    country: 'LA', courseId: p.id, courseName: p.name.replace(/^라오스\s*/, '').replace(/\s*(골프장\s*)?예약.*$/, '').trim(), area: /방비엥/.test(p.name) ? 'Vang Vieng' : /루앙프라방/.test(p.name) ? 'Luang Prabang' : 'Vientiane',
    price: p.price, cur: 'KRW', holes: 18, caddie: true, cart: !walk, ...(walk ? { noCart: true } : {}), ...(o?.min ? { minPlayers: o.min } : {}), includes: walk ? '그린피·캐디피 포함, 카트 없음' : '그린피·카트비·캐디피 포함',
    reserveUrl: `${B}/Product/GolfSingle/View.aspx?productid=${p.id}&startdate=${d}`, // startdate 가 없으면 '존재하지 않는 상품입니다'가 떠요,
  };
}
async function main() {
  const dates = datesArg(), got = new Map(), opt = new Map();
  try {
    for (const d of dates) {
      const list = listOf(await page(`${B}/Product/Ajax/Ajax_Product_SelectList.aspx`, { body: `command=targetdate&category=golfsingle&startdate=${d}&badges1=&badges2=&badges3=&badges4=&badges5=&sort=ordernum`, gap: 900 }));
      for (const p of list) if (!opt.has(p.id)) opt.set(p.id, optionsOf(await page(`${B}/Product/Ajax/Ajax_Option_SelectList_ByProductId.aspx`, { body: `category=golfsingle&productid=${p.id}&startdate=${d}`, gap: 900 })));
      got.set(d, list);
    }
  } catch (e) { if (!(e instanceof Blocked)) throw e; console.log(`블루투어 수집 중단: ${e.message}`); }
  await save('bluelao', dates, (d) => (got.get(d) || []).map((p) => rowOf(p, opt.get(p.id), d)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
