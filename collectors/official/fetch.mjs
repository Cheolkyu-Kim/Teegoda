// 골프장 공식 홈페이지에서 로그인 없이 공개된 티타임·그린피를 수집합니다.
// 골프장마다 예약 화면이 달라서, 골프장(또는 같은 시스템을 쓰는 그룹)마다 어댑터를 하나씩 둡니다.
// 원칙: 로그인 없이 누구나 보는 화면이 부르는 공개 주소만, 느린 속도로 읽습니다. 로그인·차단 우회는 하지 않습니다.
// 사용법: node collectors/official/fetch.mjs --date 2026-12-05 [--only seowon] [--delay 1500]

import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const date = args.date;
if (!date) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay ?? 1500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchedAt = new Date().toISOString();
const hhmm = (t) => `${t.slice(0, 2)}:${t.slice(2, 4)}`;

// 서원레저(서원힐스·서원밸리): /pub-api/booking/times 가 비회원 예약 화면의 티타임 목록을 JSON으로 돌려줍니다.
const seowon = {
  id: 'seowon',
  async fetch(day) {
    const base = 'https://www.seowongolf.co.kr';
    const clubs = [
      { clubId: 65, uri: 'hills', name: '서원힐스', area: '경기북부 > 파주', courses: { A: '이스트', B: '웨스트', C: '사우스' } },
      { clubId: 61, uri: 'valley', name: '서원밸리', area: '경기북부 > 파주', courses: {} },
    ];
    const rows = [];
    for (const c of clubs) {
      await sleep(delay);
      const res = await fetch(`${base}/pub-api/booking/times?clubId=${c.clubId}&date=${day.replace(/-/g, '')}&course=`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) { console.log(`${c.name}: HTTP ${res.status}`); continue; }
      const list = await res.json();
      console.log(`${c.name}: 티타임 ${list.length}건`);
      for (const t of list) {
        rows.push({
          source: 'official',
          site: 'seowongolf.co.kr',
          courseId: `seowon-${c.clubId}`,
          courseName: c.name,
          area: c.area,
          playDate: day,
          teeTime: hhmm(t.time),
          courseLayout: c.courses[t.course] ?? t.course,
          holes: t.hole,
          players: t.personnel,
          selfRound: t.isSelfRound,
          chargeType: t.chargeType,
          priceKrw: t.chargeValue,
          listPriceKrw: t.defaultChargeValue,
          cartKrw: t.cartAmount,
          reserveUrl: `${base}/${c.uri}/reservation/main`,
          fetchedAt,
        });
      }
    }
    return rows;
  },
};

// robots.txt: 일반 봇(*)에게 금지된 경로면 읽지 않습니다.
const robotsCache = new Map();
async function allowed(origin, path) {
  if (!robotsCache.has(origin)) {
    let dis = [];
    try {
      const r = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(10000) });
      if (r.ok) { let on = false; for (const line of (await r.text()).split(/\r?\n/)) { const [k, ...v] = line.split(':'); const val = v.join(':').trim(); if (/^user-agent$/i.test(k.trim())) on = val === '*'; else if (on && /^disallow$/i.test(k.trim()) && val) dis.push(val); } }
    } catch {}
    robotsCache.set(origin, dis);
  }
  return !robotsCache.get(origin).some((d) => d === '/' || path.startsWith(d.replace(/\*.*$/, '')));
}
const won = (s) => Number(String(s).replace(/[^\d]/g, '')) || null;
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// GolfRes 예약 시스템(여러 골프장 공통): 비회원 실시간 예약 화면이 날짜를 고르면 부르는
// /GolfRes/onepage/real_timelist_ajax_list.asp 가 코스·시간·홀·정상요금·할인요금 표(HTML, EUC-KR)를 돌려줍니다.
const GOLFRES = [
  { key: 'sollago', name: '솔라고', area: '충청남부 > 태안', base: 'http://sollago.co.kr' },
  { key: 'silkvalley', name: '실크밸리', area: '경기남부 > 이천', base: 'https://silkvalleygc.co.kr' },
  { key: 'incheongrand', name: '인천그랜드', area: '경기남부 > 인천', base: 'https://www.incheongrand.cc' },
  { key: 'yangsan', name: '양산', area: '경상남부 > 양산', base: 'https://yangsancc.co.kr' },
  { key: 'kosca', name: '코스카', area: '충청북부 > 음성', base: 'https://www.koscacc.kr' },
  { key: 'edenblue', name: '에덴블루', area: '경기남부 > 안성', base: 'https://www.edenblue.co.kr' },
  { key: 'yangju', name: '양주', area: '경기북부 > 남양주', base: 'https://www.yangjucc.co.kr' },
  { key: 'iksan', name: '익산', area: '전라북부 > 익산', base: 'https://santehill.co.kr' },
  { key: 'maestro', name: '마에스트로', area: '경기남부 > 안성', base: 'https://www.maestrocc.co.kr' },
  { key: 'dongwonroyal', name: '양산동원로얄', area: '경상남부 > 양산', base: 'https://www.dongwonroyalcc.co.kr' },
  { key: 'castlepine', name: '캐슬파인', area: '경기남부 > 여주', base: 'https://www.castlepine.co.kr' },
  { key: 'bearport', name: '웅포', area: '전라북부 > 익산', base: 'https://www.bearportcc.co.kr' },
];
const golfres = {
  id: 'golfres',
  async fetch(day) {
    const rows = [];
    const ymd = day.replace(/-/g, '');
    const path = '/GolfRes/onepage/real_timelist_ajax_list.asp';
    for (const c of GOLFRES) {
      if (args.club && args.club !== c.key) continue;
      try {
        if (!(await allowed(c.base, path))) { console.log(`${c.name}: robots 금지, 건너뜀`); continue; }
        await sleep(delay);
        const body = new URLSearchParams({ golfrestype: 'T', courseid: '0', usrmemcd: '10', pointdate: ymd, openyn: '1', dategbn: '5', choice_time: '00', cssncourseum: '', inputtype: 'Q' });
        const res = await fetch(base(c) + path, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', Referer: `${c.base}/GolfRes/onepage/real_reservation.asp` } });
        if (!res.ok) { console.log(`${c.name}: HTTP ${res.status}`); continue; }
        const html = new TextDecoder('euc-kr').decode(await res.arrayBuffer());
        // 전체코스 탭(tab0)만 읽어 중복을 피합니다.
        const tab0 = html.split(/id="tab1"/)[0];
        let n = 0;
        for (const tr of tab0.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
          const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
          const ti = tds.findIndex((t) => /^\d{1,2}:\d{2}$/.test(t));
          if (ti < 0) continue;
          const nums = tds.slice(ti + 1).map(won).filter((v) => v && v >= 10000);
          if (!nums.length) continue;
          const holes = Number((tds.slice(ti + 1).find((t) => /홀|H$/i.test(t)) || '').replace(/\D/g, '')) || null;
          const list = nums[0], price = nums.length > 1 ? Math.min(nums[0], nums[1]) : nums[0];
          rows.push({ source: 'official', site: new URL(c.base).hostname, courseId: `golfres-${c.key}`, courseName: c.name, area: c.area, playDate: day,
            teeTime: tds[ti].padStart(5, '0'), courseLayout: ti > 0 ? tds[ti - 1] : null, holes, priceKrw: price, listPriceKrw: list > price ? list : null,
            reserveUrl: `${c.base}/GolfRes/onepage/real_reservation.asp`, fetchedAt });
          n++;
        }
        console.log(`${c.name}: 티타임 ${n}건`);
      } catch (e) { console.log(`${c.name}: 실패 ${e.message}`); }
    }
    return rows;
  },
};
const base = (c) => c.base;

// 군산CC: 예약 화면이 부르는 공개 JSON(/api/golf/v2/golf-slots/grouped-by-course/availability)
// 브라우저로 예약 화면을 여는 어댑터용(누구나 보는 화면을 그대로 열어 읽기만 합니다). 한 번만 띄워 같이 씁니다.
let browserP = null;
const browser = () => (browserP ??= import('playwright').then(({ chromium }) => chromium.launch()));
async function withPage(fn) {
  const b = await browser(); const page = await b.newPage({ locale: 'ko-KR' });
  try { return await fn(page); } finally { await page.close(); }
}

// 군산CC: 예약 화면(/reservation?startDate=)이 부르는 golf-slots 목록(JSON)을 화면을 연 채로 받아 읽습니다.
const gunsan = {
  id: 'gunsan',
  async fetch(day) {
    const origin = 'https://www.gunsancc.net'; const path = '/api/golf/v2/golf-slots/grouped-by-course/availability';
    if (!(await allowed(origin, '/reservation'))) { console.log('군산: robots 금지'); return []; }
    await sleep(delay);
    const ymd = day.replace(/-/g, '');
    const j = await withPage(async (page) => {
      const hit = page.waitForResponse((r) => r.url().includes(path) && r.url().includes(`date=${ymd}`), { timeout: 30000 });
      await page.goto(`${origin}/reservation?startDate=${day}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const res = await hit; if (!res.ok()) throw new Error(`HTTP ${res.status()}`);
      return res.json();
    });
    const rows = [];
    for (const g of j.data?.courses ?? []) for (const t of g.golfSlots?.items ?? []) {
      if (!t.time || !t.greenFee) continue;
      rows.push({ source: 'official', site: 'gunsancc.net', courseId: 'gunsan', courseName: '군산', area: '전라북부 > 군산', playDate: day,
        teeTime: hhmm(t.time), courseLayout: [t.firstCourse?.name, t.secondCourse?.name].filter(Boolean).join('→'), holes: t.holeCount,
        players: t.guestCount, caddie: t.caddieType?.value === 'noCaddie' ? 'none' : 'caddie', priceKrw: t.greenFee, reserveUrl: `${origin}/reservation?startDate=${day}`, fetchedAt });
    }
    console.log(`군산: 티타임 ${rows.length}건`);
    return rows;
  },
};

// 모카CC(구 세일): ASP.NET 예약 화면. 달력에서 날짜를 누르면 같은 화면이 티타임 표(코스·시간·정가·할인 그린피)로 바뀝니다.
const moka = {
  id: 'moka',
  async fetch(day) {
    const origin = 'https://mokacc.co.kr'; const path = '/Reservation/Reservation.aspx';
    if (!(await allowed(origin, path))) { console.log('모카: robots 금지'); return []; }
    await sleep(delay);
    const [y, m, d] = day.split('-').map(Number);
    const now = new Date(Date.now() + 9 * 3600e3);
    const monthIdx = (y - now.getUTCFullYear()) * 12 + (m - 1 - now.getUTCMonth());
    const table = await withPage(async (page) => {
      await page.goto(origin + path, { waitUntil: 'networkidle', timeout: 40000 });
      const cells = await page.$$(`td >> text=/^\\s*${d}\\s*$/`);
      const el = cells[monthIdx]; if (!el) throw new Error('날짜 칸 없음');
      await el.click({ timeout: 8000 });
      await page.waitForFunction((s) => document.body.innerText.includes(s), `${y}년 ${m}월 ${d}일`, { timeout: 20000 });
      await sleep(1000);
      return page.$$eval('tr', (trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim())));
    });
    const rows = [];
    for (const tds of table) {
      const ti = tds.findIndex((x) => /^\d{2}:\d{2}$/.test(x)); if (ti < 0) continue;
      const nums = tds.filter((x) => /^\d{1,3}(,\d{3})+$/.test(x)).map((x) => Number(x.replace(/,/g, ''))).filter((n) => n >= 10000);
      if (!nums.length) continue;
      const price = Math.min(...nums), list = Math.max(...nums);
      rows.push({ source: 'official', site: 'mokacc.co.kr', courseId: 'moka', courseName: '모카', area: '충청북부 > 충주', playDate: day,
        teeTime: tds[ti], courseLayout: ti > 0 ? tds[ti - 1] : null, priceKrw: price, ...(list > price ? { listPriceKrw: list } : {}),
        reserveUrl: origin + path, fetchedAt });
    }
    console.log(`모카: 티타임 ${rows.length}건`);
    return rows;
  },
};

// 오창에딘버러: 예약 달력에서 날짜를 고르면 부르는 /Booking/AjaxGetTime_new (HTML 표: 시간·홀·캐디·그린피)
const ochang = {
  id: 'ochang',
  async fetch(day) {
    const origin = 'https://www.ochangedincc.com'; const path = '/Booking/AjaxGetTime_new';
    if (!(await allowed(origin, path))) { console.log('오창에딘버러: robots 금지'); return []; }
    await sleep(delay);
    const res = await fetch(origin + path, { method: 'POST', body: new URLSearchParams({ day: day.replace(/-/g, ''), change_day: '' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', Referer: `${origin}/Booking/ReservationCalendar` } });
    if (!res.ok) { console.log(`오창에딘버러: HTTP ${res.status}`); return []; }
    const html = await res.text(); const rows = [];
    for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
      if (!/^\d{2}:\d{2}$/.test(tds[0] || '')) continue;
      const price = won(tds[3]); if (!price) continue;
      rows.push({ source: 'official', site: 'ochangedincc.com', courseId: 'ochang', courseName: '오창에딘버러', area: '충청북부 > 오창', playDate: day,
        teeTime: tds[0], holes: Number((tds[1] || '').replace(/\D/g, '')) || null, caddie: /노캐디/.test(tds[2]) ? 'none' : 'caddie', priceKrw: price,
        reserveUrl: `${origin}/Booking/ReservationCalendar`, fetchedAt });
    }
    console.log(`오창에딘버러: 티타임 ${rows.length}건`);
    return rows;
  },
};

const adapters = [seowon, golfres, gunsan, ochang, moka].filter((a) => !args.only || a.id === args.only);
const all = [];
for (const a of adapters) {
  try { all.push(...(await a.fetch(date))); }
  catch (e) { console.log(`${a.id}: 실패 ${e.message}`); }
}
if (browserP) await (await browserP).close().catch(() => {});
await mkdir('data', { recursive: true });
const file = `data/official-${date}.json`;
await writeFile(file, JSON.stringify(all, null, 2));
console.log(`공식 홈페이지 ${adapters.length}개 어댑터, 티타임 ${all.length}건 저장: ${file}`);
