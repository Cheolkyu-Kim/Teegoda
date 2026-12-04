// 바이골프(BaiGolf, www.baigolf.com) 태국·베트남 골프장 가격 수집기.
// robots.txt: "User-agent:* Allow:/" (전체 허용). 이용약관에 자동 수집 금지 조항 없음(2026-12-04 확인).
// 공개 검색 결과 화면(list_c.php, 로그인 없이 보이는 골프장 목록과 날짜별 가격표)만 읽습니다. 로그인·예약은 하지 않습니다.
// 가격표 한 줄 = 시간대(예: 06:30~08:36) · 결제 방식(사전 결제/현장 결제) · 1인 가격. 현지 통화(≈THB/VND) 금액을 씁니다.
// 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/baigolf/fetch.mjs --date 2026-12-10 [--country TH,VN] [--delay 2500] [--max-pages 20]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2500));
const maxPages = Number(args['max-pages'] ?? 20);
const until = Date.now() + Number(args['max-ms'] ?? Infinity);
// 바이골프 검색의 나라 번호(검색창에서 나라 이름을 고르면 쓰는 값)
const COUNTRY = { TH: '7187', VN: '7247' };
const CUR = { TH: 'THB', VN: 'VND' };
const rate = {}; // 위안 1 = 현지 통화 몇(화면에 둘 다 나온 줄에서 계산)
const want = String(args.country || 'TH,VN').split(',').filter((c) => COUNTRY[c]);
const B = 'https://www.baigolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const text = (s = '') => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function page(country, n) {
  await sleep(delay);
  const q = new URLSearchParams({ page: String(n), keyword: '', s_type: 'provinces', s_id: COUNTRY[country], date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' });
  const r = await fetch(`${B}/list_c.php?${q}`, { headers: H });
  if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

// 골프장 한 곳 = <div class="course_list_x"> … 골프장 정보 + 가격표(table_project)
function parse(html, country) {
  const rows = [];
  const blocks = html.split('<div class="course_list_x">').slice(1);
  for (const b of blocks) {
    const id = (b.match(/course\.php\?id=(\d+)/) || [])[1];
    if (!id) continue;
    const name = text((b.match(/<p class="course_title">([\s\S]*?)<\/p>/) || [])[1]);
    const nameEn = text((b.match(/<p class="course_title_en">([\s\S]*?)<\/p>/) || [])[1]);
    const address = text((b.match(/<p class="course_location"[^>]*>([\s\S]*?)<\/p>/) || [])[1]);
    const image = (b.match(/<div class="img_wrap">[\s\S]*?<img src="(https:[^"]+)"/) || [])[1] || null;
    const rating = Number(text((b.match(/<span class="score">([\s\S]*?)<\/span>/) || [])[1])) || null;
    const table = (b.match(/<table class="table_project">([\s\S]*?)<\/table>/) || [])[1] || '';
    for (const tr of table.split(/<tr[\s>]/).slice(1)) {
      const win = text((tr.match(/<p class="time">([\s\S]*?)<\/p>/) || [])[1]);
      const m = win.match(/^(\d{1,2}):(\d{2})(?:\s*~\s*(\d{1,2}:\d{2}))?/);
      if (!m) continue;
      // 가격 칸: 현지 통화 금액(THB/VND, 앞에 ≈ 가 붙기도 함)을 고릅니다. 회원카드(B.C.C) 가격은 쓰지 않습니다.
      const box = (tr.match(/<td class="price_box">([\s\S]*?)<\/td>/) || [])[1] || '';
      const live = box.replace(/<!--[\s\S]*?-->/g, '');
      // 현지 통화 금액: "≈THB 3990" 줄, 없으면 위안 가격 아래의 "THB 5299"(line_thr) 줄. 둘 다 같은 상품의 현지 통화 금액이에요.
      const local = [...live.matchAll(/<span class="code">\s*≈?\s*(THB|VND)\s*<\/span>(?:&nbsp;|\s)*<span class="price_num"[^>]*>\s*([\d,.]+)\s*<\/span>/g)][0]
        || live.match(/<p class="line_thr">\s*(THB|VND)\s*([\d,.]+)/);
      const cny = Number(((live.match(/<span class="code">\s*CNY\s*<\/span>(?:&nbsp;|\s)*<span class="price_num"[^>]*>\s*([\d,.]+)/) || [])[1] || '').replace(/,/g, ''));
      // 현지 통화 금액이 없고 위안(CNY)만 있으면(할인가), 같은 화면의 다른 줄에서 본 환산 비율로 현지 통화로 바꿉니다.
      let price = local ? Number(local[2].replace(/,/g, '')) : 0, cur = local ? local[1] : CUR[country], approx = false;
      if (local && cny > 0) rate[cur] = price / cny;
      if (!local && cny > 0) { price = -1; approx = true; }
      if (!(price > 0) && !approx) continue;
      const clause = text((tr.match(/<td class="clauseBox">([\s\S]*?)<\/td>/) || [])[1]);
      const services = [...tr.matchAll(/<a href="javascript:;" title="([^"]+)"/g)].map((x) => x[1]);
      const holes = Number((services.find((s) => /홀$/.test(s)) || '').replace(/\D/g, '')) || null;
      const minP = Number((services.find((s) => /인 이상$/.test(s)) || '').replace(/\D/g, '')) || null;
      rows.push({
        source: 'baigolf', country, courseId: id, courseName: name || nameEn, courseNameEn: nameEn || null, address, imageUrl: image, rating,
        playDate: date, teeTime: `${m[1].padStart(2, '0')}:${m[2]}`, window: m[3] ? `${m[1].padStart(2, '0')}:${m[2]}~${m[3].padStart(5, '0')}` : null,
        holes, minPlayers: minP, caddie: services.includes('캐디') || undefined, cart: services.some((s) => /카트/.test(s)) || undefined,
        payOnSite: /현지 결제|현장 결제/.test(clause) || undefined, deposit: /보증금/.test(clause) || undefined,
        price, currency: cur, ...(approx ? { cny } : {}), reserveUrl: `${B}/course.php?id=${id}&date=${date}`, fetchedAt: new Date().toISOString(),
      });
    }
  }
  const last = Math.max(1, ...[...html.matchAll(/list_c\.php\?page=(\d+)/g)].map((x) => Number(x[1])));
  return { rows, courses: blocks.length, last };
}

const all = [];
let stopped = null;
try {
  for (const c of want) {
    let last = 1, n0 = all.length, nc = 0;
    for (let n = 1; n <= Math.min(last, maxPages) && Date.now() < until; n++) {
      const p = parse(await page(c, n), c);
      last = Math.max(last, p.last);
      all.push(...p.rows); nc += p.courses;
      if (!p.courses) break;
    }
    console.log(`${c}: 골프장 ${nc}곳, 가격 ${all.length - n0}개`);
  }
} catch (e) {
  stopped = e.message;
  console.log(e instanceof Blocked ? `차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}` : `오류로 멈추고 받은 것만 저장합니다: ${stopped}`);
}
// 위안만 있던 줄: 환산 비율을 알면 현지 통화로, 모르면 뺍니다.
for (let i = all.length - 1; i >= 0; i--) {
  const r = all[i];
  if (r.price !== -1) continue;
  if (rate[r.currency]) r.price = Math.round((r.cny * rate[r.currency]) / (r.currency === 'VND' ? 1000 : 1)) * (r.currency === 'VND' ? 1000 : 1);
  else all.splice(i, 1);
}
await mkdir('data', { recursive: true });
await writeFile(`data/baigolf-${date}.json`, JSON.stringify(all, null, 1));
console.log(`바이골프 ${all.length}개 → data/baigolf-${date}.json${stopped ? ' (중단)' : ''}`);
