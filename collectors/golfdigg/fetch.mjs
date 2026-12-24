// 골프딕(golfdigg.com, 태국 1위 골프 예약) 동남아 티타임 수집기.
// robots.txt: golfdigg.com 은 전체 허용, api.golfdigg.com 은 규칙 없음(콘텐츠 신호 안내만).
// 골프장 목록은 사이트맵(sitemap-courses.xml)의 공개 골프장 페이지에서, 골프장 id·이름·위치는 그 페이지에 들어 있는 데이터에서 읽고,
// 티타임은 골프장 페이지가 부르는 공개 목록(api.golfdigg.com/golfdigg/slot/v4/list)을 그대로 읽습니다. 로그인·예약은 하지 않습니다.
// 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golfdigg/fetch.mjs --date 2026-12-10 [--delay 1500] [--max-courses 10]
//        여러 날짜를 한 번에: --dates "2026-12-10 2026-12-11" (골프장 페이지는 한 번만 읽고 날짜별 티타임만 더 읽어요)
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay ?? 1500);
const maxCourses = Number(args['max-courses'] ?? Infinity);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', Accept: 'application/json, text/html', Referer: 'https://golfdigg.com/' };
class Blocked extends Error {}
async function get(url, json = false) {
  await sleep(delay);
  const r = await fetch(url, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`${url} HTTP ${r.status}`);
  if (!r.ok) throw new Error(`${url} HTTP ${r.status}`);
  return json ? r.json() : r.text();
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const unu = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

const byDate = Object.fromEntries(dates.map((d) => [d, []]));
const fetchedAt = new Date().toISOString();
let stopped = null, withTimes = 0;
try {
  const sm = await get('https://golfdigg.com/sitemap-courses.xml');
  const slugs = [...new Set([...sm.matchAll(/golfdigg\.com\/en\/courses\/([^<\s/"']+)/g)].map((m) => m[1]))].slice(0, maxCourses);
  console.log(`사이트맵 골프장 ${slugs.length}곳`);
  for (const slug of slugs) {
    try {
      const page = `https://golfdigg.com/en/courses/${slug}`;
      const h = (await get(page)).replace(/\\"/g, '"');
      // 대표 사진 주소(og:image)만 기록합니다. 화면 표시는 골프딕 허락을 받은 뒤에 켭니다.
      const image = (h.match(/property="og:image" content="(https:[^"]+)"/) || h.match(/content="(https:[^"]+)" property="og:image"/) || [])[1] || null;
      // 페이지 데이터의 {"course":{"id":…,"name":…,"nameEn":…} 이 이 골프장 자신입니다.
      const m = h.match(/\{"course":\{"id":"([0-9a-f]{24})","name":"([^"]*)","nameEn":"([^"]*)"/);
      if (!m) { console.log(`${slug}: 골프장 정보 못 찾음`); continue; }
      const [, id, nameTh, nameEn] = m;
      const tail = h.slice(m.index, m.index + 30000);
      const pick = (re) => (tail.match(re) || [])[1] || '';
      const title = nameEn || nameTh;
      const location = pick(/"(?:location|address|provinceName|province|areaName)":"([^"]{2,120})"/);
      // 코스 홀 수(골프장 페이지 "holes":"9"). 9홀 코스면 몇 홀 가격인지 따로 봐야 해서 남겨 둬요(scripts/nine-hole.mjs).
      const courseHoles = Number(pick(/"holes":"(\d+)/)) || null;
      const lat = pick(/"(?:latitude|lat)":"?(-?\d+\.\d+)/), lng = pick(/"(?:longitude|lng|lon)":"?(-?\d+\.\d+)/);
      // 골프장 페이지 JSON-LD의 aggregateRating(골프딕 고객 평점, 5점 만점)과 리뷰 수. 없으면 비워 둡니다.
      const agg = (h.match(/"aggregateRating":\{[^}]*\}/) || [''])[0];
      const rating = Number((agg.match(/"ratingValue":"?([\d.]+)/) || [])[1]) || null;
      const ratingCount = Number((agg.match(/"(?:reviewCount|ratingCount)":"?(\d+)/) || [])[1]) || null;
      if (args.debug) console.log(slug, id, title, '|', location, lat, lng, rating, ratingCount);
      for (const date of dates) {
      const j = await get(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=${id}&date=${date}`, true);
      const slots = (j.model?.slots ?? []).filter((s) => s.status === 'OPEN' && s.price?.price > 0 && (s.startDateString || '').startsWith(date));
      if (slots.length) withTimes++;
      for (const s of slots) {
        byDate[date].push({
          source: 'golfdigg', site: 'golfdigg.com', courseId: id, courseName: unu(title), slug, location: unu(location), ...(courseHoles ? { courseHoles } : {}),
          lat: lat ? Number(lat) : null, lng: lng ? Number(lng) : null, rating, ratingCount, playDate: date,
          teeTime: s.startDateString.slice(11, 16), price: s.price.price, currency: s.price.currency || 'THB',
          minPlayers: s.minPerson ?? null, maxPlayers: s.maxPerson ?? null,
          cartFee: s.cartSetting?.require ? s.cartSetting.priceSale ?? null : null, freeCart: !!s.freeCart, freeCaddy: !!s.freeCaddy,
          // 골프딕 예약 화면 규칙: 카트 필수(require)이고 온라인 판매(sale)면 인원수만큼 카트를 담아요(1인 1카트).
          // 카트 필수가 아니면 카트는 고르는 옵션이고(걸어서 칠 수 있음), 고르면 역시 1인 1대 값이에요.
          cartPrice: s.cartSetting?.priceSale || s.cartSetting?.priceOriginal || 0, cartRequired: !!s.cartSetting?.require, cartSale: !!s.cartSetting?.sale,
          caddyFee: s.caddySetting ? (s.caddySetting.priceSale || s.caddySetting.priceBase || s.caddySetting.priceOriginal || 0) : null,
          deal: s.priceCategory && s.priceCategory !== 'NORMAL' ? s.priceCategory : null,
          reserveUrl: page, imageUrl: image, fetchedAt,
        });
      }
      }
    } catch (e) { if (e instanceof Blocked) throw e; console.log(`${slug}: ${e.message}`); }
  }
} catch (e) { stopped = e.message; console.log(`멈춤: ${e.message}`); }
await mkdir('data', { recursive: true });
for (const [date, rows] of Object.entries(byDate)) {
  const file = `data/golfdigg-${date}.json`;
  await writeFile(file, JSON.stringify(rows, null, 2));
  console.log(`골프딕 티타임 ${rows.length}건 저장: ${file}`);
}
console.log(`골프장·날짜 ${withTimes}건에 티타임 있음${stopped ? ' · 중간에 멈춤' : ''}`);
