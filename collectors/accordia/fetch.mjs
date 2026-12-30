// 아코디아 골프(アコーディア・ゴルフ) 공식 예약 사이트(reserve.accordiagolf.com) 날짜별 플랜 가격 수집기.
// - robots.txt: "Allow: /" 이고, 시험·폐장 골프장(gid=004 등)과 /global/ 만 막습니다. 막힌 골프장은 건너뜁니다.
// - 이용약관(www.accordiagolf.com/gm/agreement.html)은 회원 등록한 사람에게 적용되는 약관이고, 이 수집기는 로그인·회원 등록·예약을 하지 않습니다(2026-12-04 확인).
// - 골프장 목록은 사이트가 쓰는 공개 목록(/api/golfc/listJson), 가격은 누구나 여는 "通常予約 검색 결과" 화면
//   (/search/regular/?/date/YYYYMMDD/term/1/gid/<번호>/exflpl/1, 만석 플랜 제외)을 읽습니다.
// - 가격은 1인 총액(税込·利用税 포함, "総額")을 씁니다. 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/accordia/fetch.mjs --date 2026-12-18 [--delay 1500] [--max-courses 5] [--near 7]
//   --near N: (선택) 오늘부터 N일 뒤까지는 매일, 그 뒤 날짜는 토·일만 받습니다. 기본 0 = 모든 날짜.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseExtraFlags, parseSurcharge, dayKind } from './surcharge.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1500));
const maxCourses = Number(args['max-courses'] ?? Infinity);
const near = Number(args.near ?? 0);
const B = 'https://reserve.accordiagolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const CACHE = new URL('./courses.json', import.meta.url);
const FEE_CACHE = args['fee-cache'] || 'accordia-fee-cache.json';
// 할증 금액은 잘 안 바뀌어 14일 보관해요. 필요한 상세 화면이 플랜×요일 종류로 약 2만 5천 개라(2026-12-25), 하루 3천 개씩 읽어 7일이면 다 못 채웠어요.
const FEE_DAYS = 14;
const feeMax = Number(args['fee-max'] ?? 1500);
let fee = {}, feeReads = 0;
const tried = new Set();

async function get(url) {
  await sleep(delay);
  const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(60000) });
  if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${url}`);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r;
}
const todayJst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const wanted = dates.filter((d) => {
  if (!near) return true;
  const diff = (Date.parse(d) - Date.parse(todayJst)) / 864e5;
  const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
  return diff <= near || dow === 0 || dow === 6;
});
if (!wanted.length) { console.log(`건너뜀: ${dates.join(' ')} 는 ${near}일 뒤 평일이라 받지 않습니다.`); process.exit(0); }

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const text = (s) => decode(s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const num = (s) => (s ? Number(String(s).replace(/[^\d]/g, '')) || null : null);

// 검색 결과(스마트폰 목록 부분)에서 플랜을 읽습니다. 플랜마다 이름·가격·총액·남은 자리·출발 시각이 있습니다.
export function parsePlans(html) {
  const s = html.indexOf('id="search_result_sp"');
  if (s < 0) return [];
  const sp = html.slice(s);
  const parts = sp.split('<div class="m-plan-sp -search-result">').slice(1);
  const out = [];
  for (const raw of parts) {
    const p = raw.replace(/<!--[\s\S]*?-->/g, '');
    const m = p.match(/submitSettingStart_0302\('(\d+)','(\d+)','([\d/]+)'\)/);
    if (!m) continue;
    const name = text((p.match(/class="m-plan-sp__name">([\s\S]*?)<\/div>/) || [])[1] || '');
    const labels = [...p.matchAll(/class="m-plan-sp__label__inner[^"]*">([\s\S]*?)<\/div>/g)].map((x) => text(x[1])).filter(Boolean);
    const price = num((p.match(/class="m-plan-sp__em">([\d,]+)</) || [])[1]);
    const total = num((p.match(/総額([\d,]+)円/) || [])[1]);
    const icons = [...p.matchAll(/src="\/pc\/images\/(ic(?:o)?n_[a-z0-9_]+)\.gif"/g)].map((x) => x[1]);
    const avail = num((p.match(/m-plan-sp__available__num">\s*([\d,]+)/) || [])[1]);
    const tb = (p.match(/<table class="m-start">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/) || [])[1] || '';
    const times = [...new Set([...tb.matchAll(/<td>\s*(\d{1,2}:\d{2})\s*<\/td>/g)].map((x) => x[1].padStart(5, '0')))].sort();
    out.push({
      gid: m[1], planId: m[2], date: m[3].replace(/\//g, '-'), planName: name, labels, priceExTax: price, price: total ?? price,
      caddie: icons.includes('icon_cady_on') ? true : icons.includes('icon_cady_off') ? false : null,
      lunch: icons.includes('icon_meal_on') ? true : icons.includes('icon_meal_off') ? false : null,
      twoSum: icons.includes('icon_2b_on') ? true : icons.includes('icon_2b_off') ? false : null,
      avail, times,
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = [];
  let stopped = null;
  // 할증 캐시는 첫 요청 전에 읽어요. 첫 요청에서 막혔을 때 빈 캐시로 덮어써 모아 둔 금액을 잃지 않게(2026-12-31).
  fee = JSON.parse(await readFile(FEE_CACHE, 'utf8').catch(() => '{}'));
  try {
    const robots = await (await get(`${B}/robots.txt`)).text();
    const badGid = new Set([...robots.matchAll(/gid=(\d+)/g)].map((m) => m[1]));
    const badPath = [...robots.matchAll(/Disallow\s*:\s*\/\*(golfCourse\/[^*\s]+)\/?\*/g)].map((m) => m[1].replace(/\/$/, ''));
    const list = (await (await get(`${B}/api/golfc/listJson`)).json()).golfcs || [];
    const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
    let added = 0;
    const courses = [];
    for (const c of list) {
      // 그랜드 코스(www.accordiagolf.com/grand/...)는 이 예약 사이트에서 검색되지 않아 뺍니다.
      if (!c.siteUrl || new URL(c.siteUrl).host !== new URL(B).host) continue;
      const path = new URL(c.siteUrl).pathname.replace(/^\/|\/$/g, '');
      if (badPath.some((b) => path.toLowerCase() === b.toLowerCase())) continue;
      let gid = cache[path];
      if (!gid) {
        try { gid = ((await (await get(c.siteUrl)).text()).match(/\/gid\/(\d+)/) || [])[1]; } catch (e) { if (e instanceof Blocked) throw e; console.log(`건너뜀 ${c.siteUrl}: ${e.message}`); }
        if (gid) { cache[path] = gid; added++; }
      }
      if (!gid || badGid.has(gid)) continue;
      courses.push({ ...c, gid, path });
    }
    if (added) await writeFile(CACHE, `${JSON.stringify(cache, null, 1)}\n`);
    console.log(`골프장 ${courses.length}곳 (목록 ${list.length}곳, 번호 새로 찾음 ${added}곳) · 날짜 ${wanted.join(' ')}`);
    // 할증 금액은 플랜마다 잘 바뀌지 않아서, 읽은 값을 FEE_CACHE 파일에 FEE_DAYS(14)일 동안 두고 다시 씁니다(Actions 캐시로 다음 날 이어 씀).
    // 한 번에 상세 화면을 feeMax 번까지만 읽어요. 못 읽은 플랜은 '금액 미확인'으로 두고 다음 수집 때 채웁니다.
    for (const c of courses.slice(0, maxCourses)) {
      for (const date of wanted) {
        const url = `${B}/search/regular/?/date/${date.replace(/-/g, '')}/term/1/gid/${c.gid}/exflpl/1`;
        let html;
        try { html = await (await get(url)).text(); } catch (e) { if (e instanceof Blocked) throw e; console.log(`건너뜀 ${c.golfcNm} ${date}: ${e.message}`); continue; }
        const plans = parsePlans(html).filter((p) => p.gid === c.gid && p.date === date && p.price > 0);
        const flags = parseExtraFlags(html);
        for (const p of plans) {
          const fl = flags[p.planId];
          if (!fl) continue;
          if (!fl.b2 && !fl.b3) { p.addFee2b = 0; p.addFee3b = 0; continue; }
          const key = `${p.planId}|${dayKind(date)}`;
          const old = fee[key];
          const fresh = old && (Date.parse(todayJst) - Date.parse(old.at)) / 864e5 < FEE_DAYS;
          if (!fresh && feeReads < feeMax && !tried.has(key)) {
            tried.add(key);
            try { const f = parseSurcharge(await (await get(`${B}/settingCourseAndTime/?gid=${c.gid}&pid=${p.planId}&date=${date.replace(/-/g, '/')}`)).text()); if (f) fee[key] = { ...f, at: todayJst }; feeReads++; } catch (e) { if (e instanceof Blocked) throw e; console.log(`할증 못 읽음 ${c.golfcNm} ${p.planId} ${date}: ${e.message}`); }
          }
          const f = fee[key];
          // 할증이 있다는데 금액을 못 읽으면 금액 모름 표시(사이트에서 그 인원일 때 최저가 비교에서 뺍니다).
          if (fl.b2) { if (f?.f2 > 0) p.addFee2b = f.f2; else p.extra2bUnknown = true; } else p.addFee2b = 0;
          if (fl.b3) { if (f?.f3 > 0) p.addFee3b = f.f3; else p.extra3bUnknown = true; } else p.addFee3b = 0;
        }
        for (const p of plans) rows.push({ source: 'accordia', courseId: c.gid, courseName: c.golfcNm, pref: c.prefNm, siteUrl: c.siteUrl, imageUrl: c.thumbnailImage || null, reserveUrl: url, playDate: date, teeTime: p.times[0] || null, priceJpy: p.price, ...p });
        console.log(`${c.golfcNm} ${date}: 플랜 ${plans.length}개`);
      }
    }
  } catch (e) {
    if (e instanceof Blocked) { stopped = e.message; console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${e.message}`); } else throw e;
  }
  await writeFile(FEE_CACHE, JSON.stringify(fee));
  console.log(`인원 할증 상세 화면 ${feeReads}번 읽음 (최대 ${feeMax}번) · 저장된 할증 ${Object.keys(fee).length}개`);
  await mkdir('data', { recursive: true });
  for (const date of wanted) {
    const mine = rows.filter((r) => r.date === date);
    const f = `data/accordia-${date}.json`;
    // 막혀서 못 받은 날짜는 빈 파일을 쓰지 않아요. 빈 파일은 '예약 마감'으로 읽혀 내일 날짜가 사이트에서 사라져요(2026-12-31: 1/1 이 빠짐).
    if (stopped && !mine.length) { console.log(`${date}: 못 받음(${stopped}) · 지난 수집분을 그대로 둡니다`); continue; }
    await writeFile(f, JSON.stringify(mine, null, 1));
    console.log(`→ ${f} (${mine.length}건, 골프장 ${new Set(mine.map((r) => r.courseId)).size}곳)${stopped ? ' · 중간에 멈춤' : ''}`);
  }
}
