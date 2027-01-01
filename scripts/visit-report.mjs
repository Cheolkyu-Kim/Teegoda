// 티고다 방문 리포트: 구글 애널리틱스 4 Data API 로 어제(한국 시간) 방문·검색·클릭을 모아 마크다운으로 씁니다.
// 실행: GA_TOKEN=<액세스 토큰> node scripts/visit-report.mjs [--date YYYY-MM-DD] [--out 파일]
// GA_TOKEN 은 GitHub Actions 에서 google-github-actions/auth(키 없는 Workload Identity)로 받습니다(.github/workflows/visit-report.yml).
// 속성 시간대가 대한민국이라 날짜는 한국 날짜 그대로입니다.
import { writeFile } from 'node:fs/promises';

const PROPERTY = process.env.GA_PROPERTY || '568933629';
const TOKEN = process.env.GA_TOKEN;
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const kst = (d) => new Date(Date.now() + 9 * 3600e3 - d * 864e5).toISOString().slice(0, 10);
const DAY = arg('--date') || kst(1);
const PREV = new Date(Date.parse(DAY) - 864e5).toISOString().slice(0, 10);
const OUT = arg('--out');
if (!TOKEN) { console.error('GA_TOKEN 이 없어요'); process.exit(1); }

async function run(body) {
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY}:runReport`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`GA ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return (j.rows || []).map((row) => [...(row.dimensionValues || []).map((v) => v.value), ...(row.metricValues || []).map((v) => Number(v.value))]);
}
const range = (s, e = s) => [{ startDate: s, endDate: e }];
const ev = (name) => ({ filter: { fieldName: 'eventName', stringFilter: { value: name } } });
const top = (dim, name, n = 10, extra = []) => run({ dateRanges: range(DAY), dimensions: [{ name: dim }, ...extra.map((x) => ({ name: x }))], metrics: [{ name: 'eventCount' }], dimensionFilter: ev(name), orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: n });
const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
const diff = (a, b) => (b ? ` (전날 ${fmt(b)})` : '');
const COUNTRY = { KR: '대한민국', JP: '일본', TH: '태국', VN: '베트남', PH: '필리핀', MY: '말레이시아', CN: '중국', TW: '대만', ID: '인도네시아', KH: '캄보디아', LA: '라오스', GU: '괌', AU: '호주', NZ: '뉴질랜드', US: '미국' };
const cn = (k) => COUNTRY[k] || k || '(없음)';
// 예약처 이름: 사이트가 예약처를 못 알아보면 도메인(golfbooking.com.vn 등)으로 보냈어요(2026-12-11까지). 같은 예약처로 합칩니다.
const HOST = [[/rakuten/, '라쿠텐 GORA'], [/maitour/, '마이투어'], [/bluelao/, '블루투어'], [/travellao/, '트래블라오'], [/swingchiangmai/, '스윙치앙마이'], [/thaigolf\.jp/, '타이골프'], [/bluemango/, '블루망고투어'], [/tour5/, '투어파이브'], [/malaysiagolfbooking/, '말레이시아 골프부킹'], [/bookgolf\.vn/, '북골프 베트남'], [/golfphuket/, '골프푸켓'], [/phuketgolf\.net/, '푸켓골프넷'], [/phuketgolfleisure/, '푸켓골프레저'], [/cambodiagolfdeal/, '캄보디아 골프딜'], [/accordiagolf/, '아코디아 골프'], [/jalan/, '자란골프'], [/baigolf/, '바이골프'], [/golft\.co/, '골프T'], [/gogolf/, '고골프'], [/baygolf/, '베이골프'], [/flightgolf/, '플라이트골프'], [/teetimes\.vn/, '티타임스 베트남'], [/golf-booking\.vn/, '골프부킹비엣남'], [/golfdigg/, '골프딕'], [/golfpang/, '골팡'], [/itsgolf/, '이츠골프'], [/golfland/, '골프랜드'], [/teeup/, '티업'], [/greenlight/, '그린라이트'], [/golfsavers/, '골프세이버스'], [/kakao/, '카카오골프예약'], [/teescanner/, '티스캐너'], [/golfbooking/, '골프부킹'], [/golface/, '골페이스'], [/golfmon/, '골프몬']];
const siteName = (s) => (/^[\w.-]+\.[a-z]{2,}$/i.test(s || '') && (HOST.find(([r]) => r.test(s)) || [])[1]) || s;
const mergeBook = (rows) => { const m = new Map(); for (const [s, c, n] of rows) { const k = `${siteName(s)}|${c}`; m.set(k, (m.get(k) || 0) + Number(n)); } return [...m].map(([k, n]) => [...k.split('|'), n]).sort((a, b) => b[2] - a[2]); };
const table = (head, rows) => rows.length ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n') : '없음';

const [tot, totPrev] = await Promise.all([DAY, PREV].map((d) => run({ dateRanges: range(d), metrics: ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'averageSessionDuration'].map((name) => ({ name })) })));
const t = tot[0] || [0, 0, 0, 0, 0], p = totPrev[0] || [];
const [chan, dev, evs, search, views, book, miss, noRes] = await Promise.all([
  run({ dateRanges: range(DAY), dimensions: [{ name: 'sessionSourceMedium' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 8 }),
  run({ dateRanges: range(DAY), dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'activeUsers' }] }),
  run({ dateRanges: range(DAY), dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: 40 }),
  top('customEvent:country', 'search', 10, ['customEvent:region']),
  top('customEvent:course', 'course_view', 10, ['customEvent:course_area']),
  top('customEvent:site', 'booking_click', 10, ['customEvent:course']),
  top('customEvent:query', 'course_search_miss', 10),
  top('customEvent:country', 'search_no_results', 10, ['customEvent:region']),
]);
// 일본어(/ja/)·중국어(/zh/) 페이지로 들어온 세션. 이 조회만 실패하면 리포트는 그대로 쓰고 '미확인'으로 적어요.
const byLang = await Promise.all([['일본어', '/ja/'], ['중국어', '/zh/']].map(async ([name, path]) => {
  const n = await run({ dateRanges: range(DAY), metrics: [{ name: 'sessions' }], dimensionFilter: { filter: { fieldName: 'landingPage', stringFilter: { matchType: 'BEGINS_WITH', value: path } } } }).then((r) => fmt(r[0]?.[0] || 0), () => '미확인');
  return `${name} ${n}`;
}));
const AUTO = new Set(['page_view', 'session_start', 'first_visit', 'user_engagement', 'scroll', 'form_start', 'form_submit', 'click']);
const KO = { search: '검색', search_no_results: '결과 0곳 검색', course_view: '골프장 열기', booking_click: '예약처로 이동', booking_cancel: '이동 안내에서 취소', rec_click: '추천 골프장 클릭', map_open: '지도', transfer_open: '왕복 차량 열기', transfer_partner_click: '차량 업체로 이동', sort_change: '정렬 변경', filter: '필터', country_select: '국가 선택', region_select: '지역 선택', date_select: '날짜 선택', course_expand: '골프장 펼치기', load_more: '더 보기', course_search_pick: '이름 검색 선택', course_search_miss: '없는 골프장 검색', currency_change: '통화 변경', detail_tab: '상세 탭', video_play: '영상 재생', review_click: '후기 링크', quick_go: '지역 바로가기', seo_cta_click: '골프장 페이지→홈', analytics_opt_out: '분석 거부' };
const evRows = evs.filter(([n]) => !AUTO.has(n));
const bookN = (evs.find(([n]) => n === 'booking_click') || [0, 0])[1];
const md = `**${Number(DAY.slice(5, 7))}/${Number(DAY.slice(8))} 티고다 방문 리포트** (구글 애널리틱스, 한국 날짜 기준)

방문자 ${fmt(t[0])}명${diff(t[0], p[0])} · 새 방문자 ${fmt(t[1])}명 · 세션 ${fmt(t[2])}${diff(t[2], p[2])} · 조회 ${fmt(t[3])}${diff(t[3], p[3])} · 평균 세션 ${Math.round(t[4] / 60)}분 ${Math.round(t[4] % 60)}초 · 예약처 이동 ${fmt(bookN)}번

**어디서 왔나**
${table(['유입', '세션'], chan.map(([a, b]) => [a, fmt(b)]))}

**기기**: ${dev.map(([a, b]) => `${{ mobile: '모바일', desktop: 'PC', tablet: '태블릿' }[a] || a} ${fmt(b)}명`).join(' · ') || '없음'}

**외국어 페이지로 들어온 세션**: ${byLang.join(' · ')}

**무엇을 했나**
${table(['행동', '횟수'], evRows.map(([n, c]) => [KO[n] || n, fmt(c)]))}

**많이 검색한 곳**
${table(['국가', '지역', '검색'], search.map(([c, r, n]) => [cn(c), r && r !== '(not set)' ? r : '전체', fmt(n)]))}

**많이 연 골프장**
${table(['골프장', '지역', '열기'], views.map(([c, a, n]) => [c, a === '(not set)' ? '' : a, fmt(n)]))}

**예약처로 넘어간 곳**
${table(['예약처', '골프장', '이동'], mergeBook(book).map(([s, c, n]) => [s, c === '(not set)' ? '' : c, fmt(n)]))}

**결과 0곳이던 검색**: ${noRes.map(([c, r, n]) => `${cn(c)} ${r && r !== '(not set)' ? r : '전체'} ${fmt(n)}번`).join(', ') || '없음'}
**목록에 없던 골프장 이름 검색**: ${miss.map(([q, n]) => `${q} (${fmt(n)})`).join(', ') || '없음'}
`;
if (OUT) await writeFile(OUT, md); else console.log(md);
