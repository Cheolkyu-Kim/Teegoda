// 골프락(m.golfrock.co.kr) 부킹·조인 목록 수집기 — 회원 계정으로 로그인해서 목록만 읽습니다.
// 골프락은 시간·가격을 로그인한 회원에게만 보여 줍니다. 저장소 주인이 약관·계정 제재 위험을 듣고
// 본인 계정 사용을 결정했습니다(2026-12-02). 계정은 GitHub 저장소 비밀값 GOLFROCK_ID(휴대폰 번호), GOLFROCK_PW 에만 둡니다.
// 읽기 전용: 목록(booking_more / booking_time_list_get / join_new_more / join_time_list_get)만 요청하고,
// 예약·글쓰기·장바구니 등은 절대 호출하지 않습니다. 요청 간격 3초, 403/429 면 멈춥니다.
// 등록자 이름·연락처는 저장하지 않습니다. 비밀값이 없으면 아무것도 하지 않고 빈 결과를 남깁니다.
// 사용법: GOLFROCK_ID=... GOLFROCK_PW=... node collectors/golfrock/fetch.mjs --date 2026-12-08 [--max-clubs 200]
import { writeFile, mkdir } from 'node:fs/promises';

const B = 'https://m.golfrock.co.kr';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const date = args.date;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const ymd = date.replace(/-/g, '');
const delay = Math.max(2000, Number(args.delay ?? 3000));
const maxClubs = Number(args['max-clubs'] ?? 200);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)';
const fetchedAt = new Date().toISOString();
class Blocked extends Error {}
const out = `data/golfrock-${date}.json`;
const rows = [];
const save = async (msg) => { await mkdir('data', { recursive: true }); await writeFile(out, JSON.stringify(rows, null, 1)); console.log(msg); };

const ID = (process.env.GOLFROCK_ID || '').replace(/\D/g, '');
const PW = process.env.GOLFROCK_PW || '';
if (!ID || !PW) { await save('골프락 계정 비밀값(GOLFROCK_ID, GOLFROCK_PW)이 없어 건너뜁니다.'); process.exit(0); }

// 쿠키(세션) 보관
const jar = new Map();
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
function keep(res) {
  for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar.set(kv.slice(0, i).trim(), kv.slice(i + 1)); }
}
async function req(path, form) {
  await sleep(delay);
  const res = await fetch(B + path, {
    method: form ? 'POST' : 'GET', redirect: 'manual',
    headers: { 'User-Agent': UA, Cookie: cookieHeader(), Referer: `${B}/`, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form) : undefined,
  });
  keep(res);
  if (res.status === 403 || res.status === 429) throw new Blocked(`${path} HTTP ${res.status}`);
  if (res.status >= 300 && res.status < 400) return { redirect: res.headers.get('location') ?? '', text: '' };
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
  return { text: await res.text() };
}
const decode = (s = '') => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const hhmm = (s) => (/^\d{4}$/.test(s) ? `${s.slice(0, 2)}:${s.slice(2)}` : s);

// 골프장 목록(코드·이름·지역): 공개 목록 페이지를 끝까지
async function clubs(more) {
  const list = new Map();
  for (let page = 1; page <= 30 && list.size < maxClubs; page++) {
    const { text: h } = await req(`/${more}?cond_area=000&cond_date=${ymd}&cond_am_yn=Y&cond_pm_yn=Y&cond_night_yn=Y&cond_sort=0&page=${page}`);
    const items = [...h.matchAll(/data-value="(\d+)"[\s\S]*?class="club_str">([\s\S]*?)<\/p>[\s\S]*?<span[^>]*>([^<]*)<\/span>/g)];
    let fresh = 0;
    for (const [, code, name, region] of items) {
      if (list.has(code)) continue;
      fresh++;
      list.set(code, { code, name: text(name).replace(/^추천\s*/, '').replace(/^CLUBD_/, '클럽디 '), region: text(region) });
    }
    if (!fresh) break;
  }
  return [...list.values()];
}

let stopped = null;
try {
  // 로그인 (화면의 Login_ok 와 같은 폼)
  await req('/member/login.asp');
  const r = await req('/member/login_ok.asp', { gopath: '', memb_handphone: ID, memb_pass: PW, auto_login: 'on' });
  const check = await req('/booking.asp');
  if (/var v_login_check\s*=\s*"";/.test(check.text)) {
    throw new Error(`로그인 실패 (${r.redirect || '응답 확인 필요'})`);
  }
  console.log('로그인 확인');

  // 부킹: 시간 목록의 fnv_move_page(…) 인자에 시간·코스·그린피가 들어 있습니다.
  const bookClubs = await clubs('booking_more.asp');
  console.log(`부킹 골프장 ${bookClubs.length}곳`);
  for (const c of bookClubs) {
    const { text: h } = await req('/booking_time_list_get.asp', { latitude: '0', longitude: '0', cond_am_yn: 'Y', cond_pm_yn: 'Y', cond_night_yn: 'Y', cond_grass_yn: '', cond_man3_yn: '', cond_nocaddy_yn: '', cond_area: '000', cond_date: ymd, cond_sort: '0', club_code_str: c.code, search_club_name: '' });
    let n = 0;
    for (const m of h.matchAll(/fnv_move_page\(([^)]*)\)/g)) {
      const a = [...m[1].matchAll(/'([^']*)'/g)].map((x) => decode(x[1]));
      // (appl_no, appl_seq, div, time, crs, fee, bigo, crs_code, reser_no, club_code, club_name, book_date, week, caddy, pay_amt, caddy_str, round)
      if (a.length < 12 || a[11] !== ymd) continue;
      const fee = Number(a[5]);
      if (!(fee > 0)) continue;
      n++;
      rows.push({
        source: 'golfrock', kind: /^[SRA]$/.test(a[2]) ? 'booking' : 'transfer', courseName: c.name, region: c.region, playDate: date,
        teeTime: hhmm(a[3]), courseLayout: a[4], priceKrw: fee, note: a[6] ? a[6].slice(0, 30) : undefined,
        caddie: a[15] || undefined, reserveUrl: `${B}/booking.asp`, fetchedAt,
      });
    }
    if (n) console.log(`${c.name}: 부킹 ${n}개`);
  }

  // 조인·양도: 로그인 상태의 목록 항목에서 시간·1인 요금·모집 정보를 읽습니다.
  const joinClubs = await clubs('join_new_more.asp');
  console.log(`조인 골프장 ${joinClubs.length}곳`);
  let sample = false;
  for (const c of joinClubs) {
    const { text: h } = await req('/join_time_list_get.asp', { latitude: '0', longitude: '0', cond_area: '000', cond_date: ymd, cond_tran_div1_yn: '', cond_tran_div2_yn: 'Y', cond_am_yn: 'Y', cond_pm_yn: 'Y', cond_night_yn: 'Y', cond_nocaddy_yn: '', cond_sort: '0', club_code_str: c.code, cond_join_mm_yn: '', cond_join_mf_yn: '', grp_div: '', tran_no: '', tran_seq: '', club_code: '', search_club_name: '' });
    for (const ul of h.split(/<ul class='listwrap'/).slice(1)) {
      const t = text(`<x ${ul}`);
      if (!sample) { console.log('조인 항목 예시(구조 확인용):', t.replace(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g, '(번호)').slice(0, 200)); sample = true; }
      const grp = (ul.match(/fnv_move_page\('(\d+)'/) || [])[1];
      const time = (t.match(/(\d{1,2}):(\d{2})/) || [])[0];
      const fee = Number(((t.match(/([\d,]{5,})\s*원/) || [])[1] || '').replace(/,/g, ''));
      if (!time || !(fee > 0)) continue;
      const seats = (t.match(/(\d)\s*(?:명|인)\s*(?:모집|구함|필요)/) || [])[1];
      rows.push({
        source: 'golfrock', kind: 'join', joinType: grp === '00' ? '양도' : '조인', courseName: c.name, region: c.region, playDate: date,
        teeTime: time.padStart(5, '0'), priceKrw: fee, seats: seats ? Number(seats) : undefined, reserveUrl: `${B}/join_new_sub.asp`, fetchedAt,
      });
    }
  }
} catch (e) {
  if (e instanceof Blocked) { stopped = e.message; console.log(`차단 응답으로 수집을 멈춥니다 (우회하지 않음): ${stopped}`); }
  else { stopped = e.message; console.log(`골프락 수집 중단: ${stopped}`); }
}
await save(`완료: ${rows.length}건 (부킹 ${rows.filter((r) => r.kind === 'booking').length}, 양도 ${rows.filter((r) => r.kind === 'transfer').length}, 조인 ${rows.filter((r) => r.kind === 'join').length})${stopped ? ` (중단: ${stopped})` : ''}`);
