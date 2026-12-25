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
const HOST = [[/rakuten/, '라쿠텐 GORA'], [/accordiagolf/, '아코디아 골프'], [/jalan/, '자란골프'], [/baigolf/, '바이골프'], [/golft\.co/, '골프T'], [/golfdigg/, '골프딕'], [/golfpang/, '골팡'], [/itsgolf/, '이츠골프'], [/golfland/, '골프랜드'], [/teeup/, '티업'], [/greenlight/, '그린라이트'], [/golfsavers/, '골프세이버스'], [/kakao/, '카카오골프예약'], [/teescanner/, '티스캐너'], [/golfbooking/, '골프부킹'], [/golface/, '골페이스'], [/golfmon/, '골프몬']];
const siteName = (s) => (/^[\w.-]+\.[a-z]{2,}$/i.test(s || '') && (HOST.find(([r]) => r.test(s)) || [])[1]) || s;
const mergeBook = (rows) => { const m = new Map(); for (const [s, c, n] of rows) { const k = `${siteName(s)}|${c}`; m.set(k, (m.get(k) || 0) + Number(n)); } return [...m].map(([k, n]) => [...k.split('|'), n]).sort((a, b) => b[2] - a[2]); };
const table = (head, rows) => rows.length ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n') : '없음';

const [tot, totPrev] = await Promise.all([DAY, PREV].map((d) => run({ dateRanges: range(d), metrics: ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'averageSessionDuration'].map((name) => ({ name })) })));
const t = tot[0] || [0, 0, 0, 0, 0], p = totPrev[0] || [];
// 봇 추정(2026-12-23부터 PC·직접 방문이 하루 90~120명, 평균 20초 안팎으로 갑자기 늘어남):
// PC + 직접 방문((direct)/(none)) 세션 중 참여하지 않은 세션(GA 기준: 10초 미만·조회 1번·행동 없음)을 봇 1명으로 셉니다.
// 사람 방문 = 방문자 - 봇 추정. GA 가 사람·봇을 직접 알려 주지 않아 추정이에요.
const BOT_RULE = 'PC·직접 방문 중 참여 없는 세션(10초 미만, 조회 1번, 행동 없음)을 봇으로 추정';
const GOAL = 1000; // 하루 방문자 목표(사람 방문 기준)
const botOf = async (d) => {
  const rows = await run({ dateRanges: range(d), dimensions: [{ name: 'deviceCategory' }, { name: 'sessionSourceMedium' }], metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }] });
  return rows.filter(([dv, sm]) => dv === 'desktop' && sm === '(direct) / (none)').reduce((a, [, , se, en]) => a + Math.max(0, se - en), 0);
};
const [bot, botPrev] = await Promise.all([botOf(DAY), botOf(PREV)]);
const human = Math.max(0, t[0] - bot), humanPrev = p.length ? Math.max(0, p[0] - botPrev) : 0;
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
const AUTO = new Set(['page_view', 'session_start', 'first_visit', 'user_engagement', 'scroll', 'form_start', 'form_submit', 'click']);
const KO = { search: '검색', search_no_results: '결과 0곳 검색', course_view: '골프장 열기', booking_click: '예약처로 이동', booking_cancel: '이동 안내에서 취소', rec_click: '추천 골프장 클릭', map_open: '지도', transfer_open: '왕복 차량 열기', transfer_partner_click: '차량 업체로 이동', sort_change: '정렬 변경', filter: '필터', country_select: '국가 선택', region_select: '지역 선택', date_select: '날짜 선택', course_expand: '골프장 펼치기', load_more: '더 보기', course_search_pick: '이름 검색 선택', course_search_miss: '없는 골프장 검색', currency_change: '통화 변경', detail_tab: '상세 탭', video_play: '영상 재생', review_click: '후기 링크', quick_go: '지역 바로가기', seo_cta_click: '골프장 페이지→홈', analytics_opt_out: '분석 거부' };
const evRows = evs.filter(([n]) => !AUTO.has(n));
const bookN = (evs.find(([n]) => n === 'booking_click') || [0, 0])[1];
const md = `**${Number(DAY.slice(5, 7))}/${Number(DAY.slice(8))} 티고다 방문 리포트** (구글 애널리틱스, 한국 날짜 기준)

**사람 방문 ${fmt(human)}명**${diff(human, humanPrev)} · 봇으로 보이는 방문 ${fmt(bot)}명 (추정: ${BOT_RULE})
목표 하루 ${fmt(GOAL)}명(사람 방문 기준) 중 ${fmt(human)}명 · ${(human / GOAL * 100).toFixed(1)}%

전체(봇 포함): 방문자 ${fmt(t[0])}명${diff(t[0], p[0])} · 새 방문자 ${fmt(t[1])}명 · 세션 ${fmt(t[2])}${diff(t[2], p[2])} · 조회 ${fmt(t[3])}${diff(t[3], p[3])} · 평균 세션 ${Math.round(t[4] / 60)}분 ${Math.round(t[4] % 60)}초 · 예약처 이동 ${fmt(bookN)}번

**어디서 왔나**
${table(['유입', '세션'], chan.map(([a, b]) => [a, fmt(b)]))}

**기기**: ${dev.map(([a, b]) => `${{ mobile: '모바일', desktop: 'PC', tablet: '태블릿' }[a] || a} ${fmt(b)}명`).join(' · ') || '없음'}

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
