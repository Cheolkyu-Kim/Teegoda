// 매일 수집 리포트: 출처마다 어디서(사이트·방식), 몇 건(골프장·티타임/플랜), 어느 나라, 새로 받았는지를 한 표로 만듭니다.
// 사용법: node scripts/collect-report.mjs <data 폴더> [--fresh 새로 받은 파일 목록.txt] [--out-md 파일] [--out-json 파일]
// 결과는 매일 수집이 data 브랜치 site/days/collect-report.md·json 으로 올리고, 실행 요약(GITHUB_STEP_SUMMARY)에도 붙입니다.
import { readdir, readFile, writeFile, appendFile } from 'node:fs/promises';

const dir = process.argv[2];
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const fresh = opt('fresh') ? new Set((await readFile(opt('fresh'), 'utf8')).split(/\s+/).filter(Boolean)) : null;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// 출처 이름 → [화면 이름, 사이트, 가져오는 방식]
const META = {
  'rakuten-gora': ['라쿠텐 GORA (일본)', 'gora.golf.rakuten.co.jp', '공식 API(초당 1회)'],
  'rakuten-gora-overseas': ['라쿠텐 GORA 해외', 'gora.golf.rakuten.co.jp', '공식 API(초당 1회)'],
  accordia: ['아코디아 골프', 'reserve.accordiagolf.com', '공개 예약 검색 화면'],
  jalan: ['자란골프', 'golf-jalan.net', '공개 달력 화면'],
  baigolf: ['바이골프', 'baigolf.com', '공개 검색 결과 화면'],
  golfsavers: ['골프세이버스', 'golfsavers.com', '사이트맵 + 공개 골프장 화면'],
  golft: ['골프T', 'golft.co.kr', '공개 골프장 화면 + 가격 조회'],
  golfdigg: ['골프딕', 'golfdigg.com', '사이트맵 + 공개 티타임 목록'],
  'golfbooking-vn': ['골프부킹 (베트남)', 'golfbooking.com.vn', '공개 티타임 목록'],
  gogolf: ['고골프', 'web.gogolf.co.id', '공개 가격 비교 화면의 조회'],
  baygolf: ['베이골프 (베트남)', 'baygolf.vn', '공개 이달 요금표'],
  flightgolf: ['플라이트골프 (베트남)', 'flightgolf.com.vn', '공개 이달 요금표'],
  teetimesvn: ['티타임스 베트남', 'teetimes.vn', '공개 예약 화면의 날짜 조회'],
  maitour: ['마이투어 (태국)', 'maitour.co.kr', '공개 가격 조회'],
  bluelao: ['블루투어 (라오스)', 'bluelao.co.kr', '공개 골프 예약 목록의 날짜 조회'],
  travellao: ['트래블라오 (라오스)', 'travellao.com', '공개 골프장 요금표'],
  swingcm: ['스윙치앙마이 (태국)', 'swingchiangmai.com', '공개 골프장 요금표'],
  thaigolfjp: ['타이골프 (태국)', 'thaigolf.jp', '공개 골프장 요금표'],
  bluemango: ['블루망고투어 (태국)', 'bluemango.kr', '공개 골프장 요금표'],
  tour5: ['투어파이브 (필리핀)', 'tour5.co.kr', '공개 상품 화면의 날짜별 요금'],
  mgb: ['말레이시아 골프부킹', 'malaysiagolfbooking.com', '공개 골프장 요금표'],
  bookgolfvn: ['북골프 베트남', 'bookgolf.vn', '공개 예약 창의 날짜별 요금'],
  golfphuket: ['골프푸켓 (태국)', 'golfphuket.com', '공개 시즌 요금표'],
  phuketgolfnet: ['푸켓골프넷 (태국)', 'phuketgolf.net', '공개 골프장 요금표'],
  cambodiagd: ['캄보디아 골프딜 (캄보디아)', 'cambodiagolfdeal.com', '공개 골프장 요금표'],
  phuketleisure: ['푸켓골프레저 (태국)', 'phuketgolfleisure.com', '공개 골프장 요금표'],
  gbvietnam: ['골프부킹비엣남', 'golf-booking.vn', '공개 예약 목록과 티타임 화면'],
  golface: ['Golface (대만)', 'golface.com', '공개 티켓 목록'],
  teeup: ['티업', 'teeupnjoy.com', '사이트맵 + 골프장 화면 구조화 데이터'],
  kakaogolf: ['카카오골프예약', 'golf.kakao.com', '공개 티타임 검색'],
  golfpang: ['골팡 (부킹)', 'golfpang.com', '공개 목록 화면'],
  'golfpang-booking': ['골팡 (부킹)', 'golfpang.com', '공개 목록 화면'],
  'golfpang-join': ['골팡 (조인)', 'golfpang.com', '공개 목록 화면'],
  golfland: ['골프랜드 (양도·조인)', 'golfland.co.kr', '공개 목록 화면'],
  itsgolf: ['이츠골프 (부킹·조인)', 'itsgolf.co.kr', '공개 목록 화면'],
  golfmon: ['골프몬 (조인)', 'golfmon.net', '공개 목록 화면'],
  greenlight: ['그린라이트 (양도·조인)', 'greenlight', '공개 목록(모든 날짜 한 번에)'],
  official: ['골프장 공식 홈페이지', '여러 곳', '공개 예약 화면(골프장별)'],
  'doubleeagle-teetimes': ['더블이글', 'doubleeagle', '공개 티타임'],
};
const KO = { KR: '한국', JP: '일본', TH: '태국', VN: '베트남', MY: '말레이시아', CN: '중국', TW: '대만', PH: '필리핀', ID: '인도네시아', SG: '싱가포르', KH: '캄보디아', LA: '라오스', MM: '미얀마', AU: '호주', NZ: '뉴질랜드', US: '미국', GU: '괌', MP: '사이판', HK: '홍콩', MO: '마카오', AE: 'UAE', MU: '모리셔스', LK: '스리랑카', OM: '오만', GB: '영국', FR: '프랑스' };
const DEF_CC = { 'rakuten-gora': 'JP', accordia: 'JP', jalan: 'JP', teeup: 'KR', kakaogolf: 'KR', golfpang: 'KR', 'golfpang-booking': 'KR', 'golfpang-join': 'KR', golfland: 'KR', itsgolf: 'KR', golfmon: 'KR', greenlight: 'KR', official: 'KR', 'doubleeagle-teetimes': 'KR', 'golfbooking-vn': 'VN', golface: 'TW' };

const srcOf = (f) => f.replace(/\.json$/, '').replace(/-?\d{4}-\d{2}-\d{2}/, '').replace(/-s\d$/, '').replace(/-japan$/, '');
const S = new Map();
for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
  const src = srcOf(f);
  if (/^(doubleeagle-courses|raw-sample)$/.test(src)) continue;
  const d = (f.match(/\d{4}-\d{2}-\d{2}/) || [])[0];
  if (d && d < today) continue;
  let rows;
  try { rows = JSON.parse(await readFile(`${dir}/${f}`, 'utf8')); } catch { continue; }
  if (!Array.isArray(rows)) rows = rows?.rows || [];
  if (!S.has(src)) S.set(src, { rows: 0, courses: new Set(), dates: new Set(), cc: new Map(), files: 0, freshFiles: 0, perDate: new Map() });
  const s = S.get(src);
  s.files++;
  if (!fresh || fresh.has(f)) s.freshFiles++;
  for (const r of rows) {
    const date = d || r.playDate || r.date;
    if (!date || date < today) continue;
    const id = String(r.courseId ?? r.courseName ?? '');
    s.rows++; s.courses.add(id); s.dates.add(date);
    s.perDate.set(date, (s.perDate.get(date) || new Set()).add(id));
    const cc = r.country || (src === 'golfdigg' ? (/viet ?nam|việt/i.test(r.location || '') ? 'VN' : 'TH') : null) || DEF_CC[src] || '?';
    if (!s.cc.has(cc)) s.cc.set(cc, new Set());
    s.cc.get(cc).add(id);
  }
}
const order = [...S.entries()].sort((a, b) => b[1].courses.size - a[1].courses.size);
const fmt = (n) => n.toLocaleString('en-US');
const out = order.map(([src, s]) => {
  const [name, site, how] = META[src] || [src, '', ''];
  const per = [...s.perDate.values()].map((x) => x.size);
  return {
    src, name, site, how, courses: s.courses.size, rows: s.rows, dates: s.dates.size,
    perDateMin: per.length ? Math.min(...per) : 0, perDateMax: per.length ? Math.max(...per) : 0,
    countries: [...s.cc.entries()].sort((a, b) => b[1].size - a[1].size).map(([c, v]) => [KO[c] || c, v.size]),
    fresh: fresh ? (s.freshFiles === s.files ? 'new' : s.freshFiles ? 'part' : 'old') : 'new',
  };
});
const tot = { courses: out.reduce((a, x) => a + x.courses, 0), rows: out.reduce((a, x) => a + x.rows, 0) };
const FR = { new: '새로', part: '일부 지난 것', old: '지난 것 유지' };
const zero = out.filter((x) => !x.rows);
const md = [
  `## 수집 리포트 ${today}`,
  '',
  `출처 ${out.length}곳 · 골프장 ${fmt(tot.courses)}곳(출처별 합) · 티타임·플랜 ${fmt(tot.rows)}건`,
  '',
  '| 출처 | 방식 | 골프장 | 티타임·플랜 | 날짜 | 나라(골프장) | 받음 |',
  '|---|---|---:|---:|---:|---|---|',
  ...out.filter((x) => x.rows).map((x) => `| ${x.name} | ${x.how} | ${fmt(x.courses)} | ${fmt(x.rows)} | ${x.dates} | ${x.countries.slice(0, 5).map(([c, n]) => `${c} ${n}`).join(', ')}${x.countries.length > 5 ? ` 외 ${x.countries.length - 5}` : ''} | ${FR[x.fresh]} |`),
  '',
  zero.length ? `받은 것 없음: ${zero.map((x) => x.name).join(', ')} (차단 응답이면 우회하지 않고 멈춤)` : '',
  '',
].join('\n');
console.log(md);
if (opt('out-md')) await writeFile(opt('out-md'), md);
if (opt('out-json')) await writeFile(opt('out-json'), JSON.stringify({ date: today, at: new Date().toISOString(), total: tot, sources: out }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
