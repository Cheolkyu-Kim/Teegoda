// 바이골프(BaiGolf, www.baigolf.com) 골프장 가격 수집기. 바이골프가 검색창에 올려 둔 모든 국가·지역을 받습니다.
// robots.txt: "User-agent:* Allow:/" (전체 허용). 이용약관에 자동 수집 금지 조항 없음(2026-12-04 확인).
// 공개 검색 결과 화면(list_c.php, 로그인 없이 보이는 골프장 목록과 날짜별 가격표)만 읽습니다. 로그인·예약은 하지 않습니다.
// 지역 목록: 검색 화면에 들어 있는 PROVINCES_JSON(중국·일본·한국·동남아·유럽·호주 등과 그 아래 성·도·주). 지역을 하나씩 검색하고
// 여러 지역에 함께 나오는 골프장은 한 번만 씁니다.
// 가격표 한 줄 = 시간대(예: 06:30~08:36) · 서비스(캐디·카트 등 포함 항목) · 결제 방식 · 1인 가격. 현지 통화 금액을 씁니다.
// 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/baigolf/fetch.mjs --date 2026-12-10 [--country TH,VN] [--delay 2000] [--max-ms 3000000]
//        --country 는 시험용 거르개예요(기본은 전부).
import { regionCountry } from '../../scripts/bg-country.mjs';
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 2000));
const until = Date.now() + Number(args['max-ms'] ?? Infinity);
const only = args.country ? new Set(String(args.country).split(',')) : null;
const B = 'https://www.baigolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const text = (s = '') => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// 서버가 잠깐 버거울 때(504 등 5xx·연결 끊김)는 20초·60초·120초 쉬고 다시 묻습니다. 403/429(차단)는 다시 묻지 않고 멈춥니다.
async function get(url) {
  let last = '';
  for (const wait of [0, 20000, 60000, 120000]) {
    if (wait) { console.log(`  잠시 쉬고 다시 시도 (${wait / 1000}초, ${last})`); await sleep(wait); }
    await sleep(delay);
    let r;
    try { r = await fetch(url, { headers: H, signal: AbortSignal.timeout(90000) }); } catch (e) { last = e.message; continue; }
    if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status}`);
    if (r.status >= 500) { last = `HTTP ${r.status}`; continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    try { return await r.text(); } catch (e) { last = e.message; }
  }
  throw new Error(last);
}
const listUrl = (sid, n) => `${B}/list_c.php?${new URLSearchParams({ page: String(n), keyword: '', s_type: 'provinces', s_id: String(sid), date, time: '', price: '', pay: '', oby: '0', ser: '', pref: '0', lan: 'ko_kr' })}`;

// 통화 → 국가. 중국 묶음 안의 한국·대만·홍콩·마카오, 유럽처럼 통화가 여러 나라에 걸치는 곳은 지역 이름으로 정합니다.
const CUR_CC = { THB: 'TH', VND: 'VN', MYR: 'MY', SGD: 'SG', IDR: 'ID', PHP: 'PH', KHR: 'KH', LAK: 'LA', MMK: 'MM', JPY: 'JP', KRW: 'KR', CNY: 'CN', RMB: 'CN', TWD: 'TW', HKD: 'HK', MOP: 'MO', AUD: 'AU', NZD: 'NZ', GBP: 'GB', CZK: 'CZ', HUF: 'HU' };
const REGION_CC = { 부산: 'KR', 서울: 'KR', 제주도: 'KR', 대만: 'TW', 홍콩: 'HK', 마카오: 'MO', 싱가폴: 'SG', 파리: 'FR', 스코틀랜드: 'GB', 슬로바키아: 'SK',
  태국: 'TH', 참빠삭: 'LA', 루앙프라방: 'LA', 비엔티안: 'LA', 씨엠립: 'KH', 프놈펜: 'KH', 만달레이: 'MM', 양곤: 'MM', 마닐라: 'PH' };
const AREA_CC = { 중국: 'CN', 일본: 'JP', 한국: 'KR' };
const ADDR_CC = [[/thailand|泰国|태국/i, 'TH'], [/viet ?nam|越南|베트남/i, 'VN'], [/malaysia|马来西亚|말레이시아/i, 'MY'], [/singapore|新加坡|싱가포르/i, 'SG'], [/indonesia|印尼|印度尼西亚|bali|인도네시아/i, 'ID'], [/philippines|菲律宾|필리핀/i, 'PH'], [/cambodia|柬埔寨|캄보디아/i, 'KH'], [/laos|老挝|라오스/i, 'LA'], [/myanmar|缅甸|미얀마/i, 'MM'], [/australia|澳大利亚|호주/i, 'AU'], [/new zealand|新西兰|뉴질랜드/i, 'NZ'], [/austria|奥地利|오스트리아/i, 'AT'], [/czech|捷克|체코/i, 'CZ'], [/hungary|匈牙利|헝가리/i, 'HU'], [/slovakia|斯洛伐克|슬로바키아/i, 'SK']];
const countryOf = (area, region, cur, address) => REGION_CC[region] || regionCountry(region) || (ADDR_CC.find(([re]) => re.test(address || '')) || [])[1] || CUR_CC[cur] || AREA_CC[area] || null;

// 골프장 한 곳 = <div class="course_list_x"> … 골프장 정보 + 가격표(table_project)
let charteredSkip = 0;
function parse(html, area, region, seen) {
  const rows = [];
  const blocks = html.split('<div class="course_list_x">').slice(1);
  let fresh = 0;
  for (const b of blocks) {
    const id = (b.match(/course\.php\?id=(\d+)/) || [])[1];
    if (!id || seen.has(id)) continue;
    seen.add(id); fresh++;
    const name = text((b.match(/<p class="course_title">([\s\S]*?)<\/p>/) || [])[1]);
    const nameEn = text((b.match(/<p class="course_title_en">([\s\S]*?)<\/p>/) || [])[1]);
    const address = text((b.match(/<p class="course_location"[^>]*>([\s\S]*?)<\/p>/) || [])[1]);
    const image = (b.match(/<div class="img_wrap">[\s\S]*?<img src="(https:[^"]+)"/) || [])[1] || null;
    const rating = Number(text((b.match(/<span class="score">([\s\S]*?)<\/span>/) || [])[1])) || null;
    const table = (b.match(/<table class="table_project">([\s\S]*?)<\/table>/) || [])[1] || '';
    const courseRows = [];
    for (const tr of table.split(/<tr[\s>]/).slice(1)) {
      const win = text((tr.match(/<p class="time">([\s\S]*?)<\/p>/) || [])[1]);
      const m = win.match(/^(\d{1,2}):(\d{2})(?:\s*~\s*(\d{1,2}:\d{2}))?/);
      if (!m) continue;
      // 가격 칸: 현지 통화 금액(앞에 ≈ 가 붙기도 함). 위안(CNY)만 있으면 위안을 현지 통화로 봅니다(중국). 회원카드(B.C.C) 가격은 쓰지 않습니다.
      const live = ((tr.match(/<td class="price_box">([\s\S]*?)<\/td>/) || [])[1] || '').replace(/<!--[\s\S]*?-->/g, '');
      // 바이골프 카드(차터드) 회원 전용 특가: 같은 시간대·같은 포함 항목의 일반 상품 옆에 더 싼 값으로 나란히 나오고, 일반 상품과 달리
      // 가격 칸에 회원가 표시(member-tag-mini, B.C.C 할인 표시)가 없어요. 일반 사용자는 결제 단계에서 '특가 요금은 차터드 카드 회원만
      // 예약할 수 있습니다'로 막힙니다(2026-12-10, 바나힐 12/12 확인). 회원가 표시가 없는 상품만 있는 골프장(실시간 연동 상품 등)도 있어서,
      // 같은 골프장·시간대·포함 항목에 회원가 표시가 있는 일반 상품이 함께 있을 때만 표시 없는 쪽을 회원 전용 특가로 보고 뺍니다(아래 courseRows).
      const tagged = /member-tag-mini|bcc_reduce_tag/.test(live);
      const amounts = [...live.matchAll(/<span class="code">\s*≈?\s*([A-Z]{3})\s*<\/span>(?:&nbsp;|\s)*<span class="price_num"[^>]*>\s*([\d,.]+)\s*<\/span>/g)].map((x) => [x[1], Number(x[2].replace(/,/g, ''))]);
      const thr = live.match(/<p class="line_thr">\s*([A-Z]{3})\s*([\d,.]+)/);
      if (thr) amounts.push([thr[1], Number(thr[2].replace(/,/g, ''))]);
      const local = amounts.find(([c]) => c !== 'CNY') || amounts.find(([c]) => c === 'CNY');
      if (!local || !(local[1] > 0)) continue;
      const cny = (amounts.find(([c]) => c === 'CNY') || [])[1] || null;
      const clause = text((tr.match(/<td class="clauseBox">([\s\S]*?)<\/td>/) || [])[1]);
      const services = [...tr.matchAll(/<a href="javascript:;" title="([^"]+)"/g)].map((x) => x[1]);
      const holes = Number((services.find((s) => /홀$/.test(s)) || '').replace(/\D/g, '')) || null;
      const minP = Number((services.find((s) => /인 이상$/.test(s)) || '').replace(/\D/g, '')) || null;
      const country = countryOf(area, region, local[0], address);
      // 예약 버튼의 data-is-fee="1" = 일본 '현장 현금 결제' 상품(결제 단계 서비스 수수료 없음). 그 밖의 현장 결제 상품은 수수료가 붙어요(scripts/booking-fee.mjs).
      const isFee = (tr.match(/data-is-fee="(\d)"/) || [])[1];
      courseRows.push({
        _tagged: tagged,
        source: 'baigolf', country, areaGroup: area, region, courseId: id, courseName: name || nameEn, courseNameEn: nameEn || null, address, imageUrl: image, rating,
        playDate: date, teeTime: `${m[1].padStart(2, '0')}:${m[2]}`, window: m[3] ? `${m[1].padStart(2, '0')}:${m[2]}~${m[3].padStart(5, '0')}` : null,
        // services: 그 행에 붙은 서비스 아이콘 전체(예: ['18홀','캐디','2인 카트']). 빈 배열이면 아이콘이 아예 없는 행이에요.
        holes, minPlayers: minP, services, caddie: services.includes('캐디') || undefined, cart: services.some((s) => /카트/.test(s)) || undefined,
        payOnSite: /현지 결제|현장 결제/.test(clause) || undefined, deposit: /보증금/.test(clause) || undefined, ...(isFee != null ? { isFee: isFee === '1' } : {}),
        price: local[1], currency: local[0], ...(cny && local[0] !== 'CNY' ? { cny } : {}), reserveUrl: `${B}/course.php?id=${id}&date=${date}`, fetchedAt: new Date().toISOString(),
      });
    }
    const slot = (r) => [r.window || r.teeTime, r.services.join(','), !!r.payOnSite, !!r.deposit].join('|');
    const hasTagged = new Set(courseRows.filter((r) => r._tagged).map(slot));
    for (const { _tagged, ...r } of courseRows) {
      if (!_tagged && hasTagged.has(slot(r))) { charteredSkip++; continue; }
      rows.push(r);
    }
  }
  const last = Math.max(1, ...[...html.matchAll(/list_c\.php\?page=(\d+)/g)].map((x) => Number(x[1])));
  return { rows, blocks: blocks.length, fresh, last };
}

const all = [];
const seen = new Set();
const stat = {};
let stopped = null, blocked = false;
try {
  const home = await get(`${B}/list_c.php?lan=ko_kr`);
  const pj = home.match(/PROVINCES_JSON\s*=\s*(\[[\s\S]*?\]);/);
  if (!pj) throw new Error('지역 목록(PROVINCES_JSON)을 찾지 못했어요');
  const areas = JSON.parse(pj[1]);
  const regions = areas.flatMap((a) => (a.area_list || []).map((r) => ({ area: a.area_name, id: r.region_id, name: r.region_name })));
  // 태국처럼 지역 목록(PROVINCES_JSON)에 안 나오고 도시 목록(CITIES_JSON·HOT_CITIES_JSON)으로만 나오는 나라도 빠지지 않게,
  // 도시 목록에 들어 있는 상위 지역 번호도 모두 훑습니다. 태국 전체 번호(7187)는 예전부터 쓰던 값이라 함께 넣어요.
  const known = new Set(regions.map((r) => String(r.id)));
  const extra = new Map([['7187', '태국']]);
  for (const v of ['CITIES_JSON', 'HOT_CITIES_JSON']) {
    const mm = home.match(new RegExp(`${v}\\s*=\\s*([\\[{][\\s\\S]*?[\\]}]);`));
    if (!mm) continue;
    try {
      const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return;
        for (const [k, val] of Object.entries(o)) {
          if (/^(province_id|provinces_id|region_id|parent_id|pid)$/.test(k) && /^\d+$/.test(String(val)) && !known.has(String(val)) && !extra.has(String(val))) extra.set(String(val), o.province_name || o.region_name || o.parent_name || '');
          else if (typeof val === 'object') walk(val);
        } };
      walk(JSON.parse(mm[1]));
    } catch { /* 형식이 다르면 건너뜀 */ }
  }
  for (const [id, name] of extra) if (!known.has(id)) regions.push({ area: '기타', id, name });
  console.log(`지역 목록 밖에서 더 훑을 번호 ${[...extra.keys()].filter((id) => !known.has(id)).length}개`);
  console.log(`지역 ${regions.length}곳 (${areas.map((a) => `${a.area_name} ${(a.area_list || []).length}`).join(', ')})`);
  // 한 지역이 계속 실패해도 전체를 멈추지 않고 다음 지역으로 넘어간 뒤, 끝에 실패한 지역만 한 번 더 받습니다.
  const doRegion = async (rg) => {
    let last = 1, got = 0;
    const rc = {};
    const rows = [];
    const mine = new Set(seen); // 지역이 중간에 실패하면 이 지역에서 본 골프장은 '본 것'으로 치지 않아요(다시 받을 때 빠지지 않게)
    for (let n = 1; n <= last; n++) {
      const p = parse(await get(listUrl(rg.id, n)), rg.area, rg.name, mine);
      last = Math.min(p.last, 200);
      rows.push(...(only ? p.rows.filter((r) => only.has(r.country)) : p.rows));
      got += p.blocks;
      if (!p.blocks) break;
    }
    for (const id of mine) seen.add(id);
    all.push(...rows);
    for (const r of rows) { stat[r.country || '?'] = (stat[r.country || '?'] || 0) + 1; rc[`${r.country || '?'} ${r.currency}`] = (rc[`${r.country || '?'} ${r.currency}`] || 0) + 1; }
    console.log(`  ${rg.area} > ${rg.name}: 골프장 ${got}곳, 가격 ${Object.entries(rc).map(([k, v]) => `${k} ${v}`).join(', ') || '없음'} (${last}쪽)`);
  };
  let failed = [];
  let streak = 0;
  for (const rg of regions) {
    if (Date.now() > until) { stopped = '시간 한도'; break; }
    try { await doRegion(rg); streak = 0; } catch (e) {
      if (e instanceof Blocked) throw e;
      failed.push(rg); streak++;
      console.log(`  ${rg.area} > ${rg.name}: 실패 (${e.message}) → 끝에 다시 받기`);
      if (streak >= 5) { console.log('  연속 5개 지역 실패: 서버가 버거워 보여 3분 쉽니다'); await sleep(180000); streak = 0; }
    }
  }
  if (failed.length && !stopped) {
    console.log(`실패한 지역 ${failed.length}곳 다시 받기 (1분 뒤)`);
    await sleep(60000);
    const again = failed; failed = [];
    for (const rg of again) { try { await doRegion(rg); } catch (e) { if (e instanceof Blocked) throw e; failed.push(rg); } }
  }
  if (failed.length) stopped = `빠진 지역 ${failed.length}곳: ${failed.map((r) => `${r.area} > ${r.name}`).join(', ')}`;
} catch (e) {
  stopped = e.message; blocked = e instanceof Blocked;
  console.log(e instanceof Blocked ? `차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}` : `오류로 멈추고 받은 것만 저장합니다: ${stopped}`);
}
console.log(`골프장 ${seen.size}곳, 가격 ${all.length}개, 국가별 ${JSON.stringify(stat)}`);
await mkdir('data', { recursive: true });
console.log(`카드 회원 전용 특가(같은 시간대 일반 상품 옆, 회원가 표시 없는 상품) ${charteredSkip}건은 받지 않았어요.`);
// 차단·끊김으로 한 건도 못 받았으면 빈 파일을 쓰지 않습니다. 빈 파일은 '예약 마감'으로 읽혀서
// 내일 날짜가 지난 수집분으로 채워지지 않고 사이트에서 사라졌어요(2026-12-27). 파일이 없으면 keep-previous 가 채웁니다.
if (all.length || !stopped) await writeFile(`data/baigolf-${date}.json`, JSON.stringify(all, null, 1));
console.log(`바이골프 ${all.length}개 → data/baigolf-${date}.json${stopped ? ` (중단: ${stopped})` : ''}`);
if (blocked) process.exitCode = 3; // 차단(403 등)이면 부른 쪽이 남은 날짜를 더 묻지 않고 멈출 수 있게 알려요
