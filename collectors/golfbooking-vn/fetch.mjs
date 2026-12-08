// 골프부킹(golfbooking.com.vn, 베트남 ITG사) 날짜별 티타임 가격 수집기. 사이트 골프장 목록의 모든 골프장을 받습니다.
// robots.txt: "User-agent: * Allow: /" (AI 학습용 봇만 막음). 이용약관에 자동 수집 금지 조항 없음(2026-12-07 확인).
// 로그인 없이 보이는 골프장 요금 화면(…-sf{번호}?datetime=날짜)만 읽습니다. 장바구니·로그인·예약은 하지 않습니다.
// 화면의 티타임 한 칸 = 시각 · 공시가 · 베트남인 가격 · 외국인 가격 · 포함 항목(그린피·캐디·카트). 한국 손님 기준이라 외국인 가격을 씁니다.
// 요청 간격 1.5초, 403/429 면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golfbooking-vn/fetch.mjs --dates "2026-12-10 2026-12-11" [--delay 1500] [--max-courses 5]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1500));
const maxCourses = Number(args['max-courses'] ?? Infinity);
const B = 'https://golfbooking.com.vn';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko,en;q=0.8,vi;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const ent = (s = '') => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&#8211;|&ndash;/g, '–').replace(/&nbsp;/g, ' ');
const text = (s = '') => ent(s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// 베트남어 성조 기호를 떼서 지역 찾기(영문 지명 규칙)에 쓸 수 있게 합니다.
const ascii = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

async function get(url) {
  await sleep(delay);
  const r = await fetch(url, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${url}`);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r.text();
}

// 1) 골프장 목록: /danh-sach-san-golf 와 그 다음 쪽들(page-2, page-3 …)에서 '…-sf{번호}' 주소를 모두 모읍니다.
//    카드 글자(이름 다음 주소)도 같이 남겨 지역을 정하는 데 씁니다.
async function courseList() {
  const found = new Map();
  for (let p = 1; p <= 50; p++) {
    const html = await get(p === 1 ? `${B}/danh-sach-san-golf` : `${B}/danh-sach-san-golf/page-${p}`);
    let added = 0;
    for (const m of html.matchAll(/href=["'](?:https:\/\/golfbooking\.com\.vn)?(\/[a-z0-9-]*-sf(\d+))(?:\?[^"']*)?["']/g)) {
      const id = m[2];
      if (!found.has(id)) {
        // 이 링크 뒤쪽 카드 글자(이름·주소)를 조금 떼어 둡니다.
        const from = html.indexOf('>', m.index) + 1;
        const card = text(html.slice(from, from + 1500)).replace(/^(Hot deal|Khuyến mãi|Có đánh đèn|\s)+/g, '').slice(0, 200);
        found.set(id, { id, url: B + m[1], card });
        added++;
      }
    }
    if (!added && p > 1) break;
  }
  return [...found.values()];
}

// 2) 골프장 화면 한 날짜: orderHotdeal('06:32','0','108','31','4700000','5445000','4700000','2026-12-19','', '0','0','0','점심 포함','Green Fee & Caddie Fee & 1/2 Buggy','1-4',…)
//    인자 순서: 시각, ?, 요금 번호, 골프장 번호, 베트남인 가격, 공시가, 외국인 가격, 날짜, …, 메모(점심 등), 포함 항목, 인원
function parseSlots(html, date) {
  const out = new Map();
  for (const m of html.matchAll(/orderHotdeal\(([\s\S]*?)\)\s*"/g)) {
    const a = [...ent(m[1]).matchAll(/(["'])((?:\\.|(?!\1).)*)\1/g)].map((x) => x[2].replace(/\\\//g, '/'));
    if (a.length < 15 || a[7] !== date) continue;
    const time = a[0], vn = Number(a[4]), pub = Number(a[5]), fx = Number(a[6]);
    const price = fx > 0 ? fx : vn;
    if (!/^\d{1,2}:\d{2}$/.test(time) || !(price > 0)) continue;
    const key = `${time}|${price}|${a[13]}`;
    if (out.has(key)) continue; // 같은 티타임이 '핫딜'과 시간대 목록에 두 번 나옵니다.
    const inc = a[13] || '';
    out.set(key, {
      teeTime: time.padStart(5, '0'), price, priceVn: vn || null, listPrice: pub > price ? pub : null, rateId: a[2],
      includes: inc, caddie: /caddie|캐디/i.test(inc), cart: /buggy|cart|카트|버기/i.test(inc), cartShare: /1\/2/.test(inc) || null,
      meal: a[12] || null, players: a[14] || null,
    });
  }
  return [...out.values()];
}

const fetchedAt = new Date().toISOString();
const rows = [];
let stopped = null;
try {
  const list = (await courseList()).slice(0, maxCourses);
  console.log(`골프장 ${list.length}곳 (목록 전체)`);
  let n = 0;
  for (const c of list) {
    n++;
    for (const date of dates) {
      let html;
      try { html = await get(`${c.url}?datetime=${date}&lang=kr`); }
      catch (e) { if (e instanceof Blocked) throw e; console.log(`건너뜀 ${c.url} ${date}: ${e.message}`); continue; }
      if (!c.nameKo) {
        const title = ent((html.match(/<title[^>]*>([^<]*)/) || [])[1] || '');
        c.nameKo = title.replace(/^\s*\[\d{4}\]\s*/, '').replace(/\s*(요금표|그린피|가격|\|).*$/, '').trim() || null;
        // 몇몇 골프장은 제목에 검색어 목록(쉼표로 이어진 말)이 들어 있어요. 그때는 화면 제목(h1)이나 영어 이름을 씁니다.
        if (c.nameKo && (c.nameKo.split(',').length > 2 || /[:：]/.test(c.nameKo))) {
          const h1 = ent(((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/^\s*\[\d{4}\]\s*/, '').replace(/\s*(요금표|그린피|가격|\|).*$/, '').trim();
          c.nameKo = h1 && h1.split(',').length <= 2 && !/[:：]/.test(h1) ? h1 : null;
        }
        const ld = (html.match(/"@type":\s*"GolfCourse"[\s\S]{0,400}?"name":\s*"([^"]+)"/) || [])[1];
        c.nameEn = ld || null;
        const addr = (html.match(/"streetAddress":\s*"([^"]*)"[\s\S]{0,200}?"addressLocality":\s*"([^"]*)"/) || []);
        c.address = addr[1] ? `${addr[1]}, ${addr[2]}` : null;
      }
      const slots = parseSlots(html, date);
      for (const s of slots) rows.push({
        source: 'golfbooking-vn', country: 'VN', courseId: c.id, courseName: c.nameKo || c.nameEn || c.card.slice(0, 60), courseNameEn: c.nameEn,
        address: c.address || c.card, addressAscii: ascii(`${c.address || ''} ${c.card}`), playDate: date, ...s, cur: 'VND',
        reserveUrl: `${c.url}?datetime=${date}`, fetchedAt,
      });
      if (!slots.length && dates.length > 1 && date === dates[0]) { /* 첫 날짜에 없어도 다른 날짜는 볼 수 있어 계속 봅니다 */ }
    }
    if (n % 20 === 0) console.log(`${n}/${list.length}곳 진행`);
  }
} catch (e) {
  stopped = e instanceof Blocked ? `차단 응답으로 멈춤: ${e.message}` : `오류로 멈춤: ${e.message}`;
  console.log(stopped);
}
await mkdir('data', { recursive: true });
for (const date of dates) {
  const r = rows.filter((x) => x.playDate === date);
  await writeFile(`data/golfbooking-vn-${date}.json`, JSON.stringify(r, null, 1));
  console.log(`${date}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, 티타임 ${r.length}건 → data/golfbooking-vn-${date}.json${stopped ? ' (' + stopped + ')' : ''}`);
}
