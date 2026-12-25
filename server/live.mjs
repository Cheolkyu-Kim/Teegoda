// 티고다 실시간 추가 조회 서버 (AWS Lightsail 서울). 프로토콜은 server/README.md.
// 요청이 오면 국내 예약처 수집기를 동시에 돌리고, 예약처 하나가 끝날 때마다 그 결과를 사이트 형식으로 바꿔
// 같은 지역 골프장만 흘려보냅니다. 결과는 임시 폴더에서 바로 지우고, 같은 요청을 묶으려고 메모리에 10분만 둡니다.
// 실행: PORT=8080 ALLOW_ORIGIN=https://teegoda.com node server/live.mjs
import http from 'node:http';
import { reviews, setCourses, prefillOne, ytStats, ytCached, ytHas } from './reviews.mjs';
import { readPackage } from './pkg.mjs';
import { flightQuote } from './flight.mjs';
import https from 'node:https';
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = Number(process.env.PORT || 8080);
const ORIGIN = process.env.ALLOW_ORIGIN || 'https://teegoda.com';
const TTL = 10 * 60e3; // 이 안에 같은 조회가 오면 다시 조회하지 않고 그 결과를 그대로 씁니다
const KEEP = 60 * 60e3; // 끝난 조회 결과를 메모리에 두는 시간(1시간). 다음 사람에게 먼저 보여 주고 뒤에서 다시 조회해 고칩니다
const KR_REGIONS = ['경기남부', '경기북부', '충청북부', '충청남부', '경상북부', '경상남부', '전라북부', '전라남부', '강원서부', '강원동부', '제주'];

// 예약처별 수집기. 저장형(제휴·API) 데이터는 사이트가 이미 가지고 있으니 여기서는 국내 비제휴처만 조회합니다.
// 골프락(회원 로그인)은 요청형 조회에도 넣지 않습니다. 골프몬은 차단 응답을 줘서 뺐습니다.
// 예약처마다 시간 제한(BUDGET)을 두고, 넘으면 그때까지 받은 것만 보여 줍니다. 요청 간격은 사이트당 한 번에 하나, 1초 안팎.
const BUDGET = Number(process.env.LIVE_BUDGET_MS || 20e3);
const SITE = process.env.SITE_URL || 'https://teegoda.com/';
// 골팡 지역 코드(골팡 화면의 지역 선택 값)
const GP = { 경기남부: ['5'], 경기북부: ['1'], 강원서부: ['1'], 강원동부: ['8'], 충청북부: ['4'], 충청남부: ['4'], 경상북부: ['16', '3'], 경상남부: ['16', '3'], 전라북부: ['16', '6'], 전라남부: ['16', '6'], 제주: ['16', '7'] };
const gp = (q) => (GP[q.region] ? ['--sector', GP[q.region][0], ...(GP[q.region][1] ? ['--sector2', GP[q.region][1]] : [])] : []);
const lim = ['--max-ms', String(BUDGET)];
const SOURCES = [
  // 티스캐너: 약관상 자동 수집 금지라 제휴가 될 때까지 실시간 조회에서도 뺍니다(2026-12-04).
  { name: '티업', args: (q, m) => ['collectors/teeup/fetch.mjs', '--date', q.date, '--delay', '1200', ...lim, ...(q.region && m.teeup.get(q.region)?.size ? ['--ids', [...m.teeup.get(q.region)].join(',')] : [])] },
  { name: '골팡', args: (q) => ['collectors/golfpang/fetch.mjs', '--date', q.date, '--kind', 'booking', '--delay', '2000', ...lim, ...gp(q)] },
  { name: '골팡 조인', args: (q) => ['collectors/golfpang/fetch.mjs', '--date', q.date, '--kind', 'join', '--delay', '2000', ...lim, ...gp(q)] },
  { name: '이츠골프', args: (q) => ['collectors/itsgolf/fetch.mjs', '--date', q.date, '--delay', '1500', ...lim] },
  { name: '공식 홈페이지', args: (q) => ['collectors/official/fetch.mjs', '--date', q.date, ...lim] },
];

// 사이트에 이미 올라간 저장 데이터로 "골프장 이름 → 지역"과 "지역 → 티업 골프장 번호"를 만듭니다.
// 골팡·이츠골프는 지역 이름 체계가 달라서(한강이남, 경기 안성시 …) 이 표로 우리 지역에 맞춥니다.
const loose = (s = '') => s.replace(/\|.*/, '').replace(/\([^)]*\)/g, '').replace(/\s+(P|퍼블릭|대중제)$/i, '')
  .replace(/CC|GC|C\.C|G\.C|컨트리클럽|골프클럽|골프앤리조트|골프리조트|리조트|골프장|골프|클럽/gi, '').replace(/[\s()\-·&.]/g, '').toLowerCase();
let MAP = { at: 0, date: '', area: new Map(), teeup: new Map() };
async function regionMap(date) {
  if (MAP.date === date && Date.now() - MAP.at < 3600e3) return MAP;
  try {
    const idx = await (await fetch(new URL('days/index.json', SITE), { signal: AbortSignal.timeout(10e3) })).json();
    const days = idx.days.map((d) => d.date).sort();
    const pick = days.includes(date) ? date : days.filter((d) => d <= date).pop() || days[days.length - 1];
    const day = await (await fetch(new URL(`days/real-${pick}.json`, SITE), { signal: AbortSignal.timeout(20e3) })).json();
    const area = new Map(), teeup = new Map();
    for (const c of day.courses || []) {
      if (c.country !== 'KR') continue;
      const top = (c.area || '').split(' > ')[0];
      if (!KR_REGIONS.includes(top)) continue;
      for (const n of [c.name, ...String(c.id).split('+').map((x) => x.replace(/^kr-[a-z]+-/, ''))]) if (n && !/^\d+$/.test(n)) area.set(loose(n), c.area);
      const tu = (c.urls?.['티업'] || '').match(/\/club\/(\d+)/);
      if (tu) { if (!teeup.has(top)) teeup.set(top, new Set()); teeup.get(top).add(tu[1]); }
    }
    MAP = { at: Date.now(), date, area, teeup };
  } catch (e) { console.log('region map:', e.message); }
  return MAP;
}
// 표에 없는 골프장은 예약처 지역 이름으로 어림합니다(경기 북쪽 시군은 경기북부, 나머지 경기·한강이남은 경기남부).
const NORTH = /파주|고양|의정부|양주|포천|동두천|연천|가평|남양주|구리|김포/;
const guess = (a = '') => (/^강북\/경춘/.test(a) ? '경기북부' : /^한강이남/.test(a) ? '경기남부' : /^경기/.test(a) ? (NORTH.test(a) ? '경기북부' : '경기남부') : a);
const areaOf = (c, m) => (KR_REGIONS.includes((c.area || '').split(' > ')[0]) ? c.area : m.area.get(loose(c.name)) || guess(c.area));

// 영상 미리 채우기: 사이트 최신 데이터의 골프장 목록을 하루 한 번 받고, 1분에 한 곳씩 찾습니다(server/reviews.mjs).
async function loadCourses() {
  try {
    const idx = await (await fetch(new URL('days/index.json', SITE), { signal: AbortSignal.timeout(10e3) })).json();
    const d = idx.days.map((x) => x.date).sort()[0];
    const day = await (await fetch(new URL(`days/real-${d}.json`, SITE), { signal: AbortSignal.timeout(60e3) })).json();
    setCourses(day.courses || []); console.log('prefill courses', (day.courses || []).length);
  } catch (e) { console.log('prefill courses:', e.message); }
}
if (process.env.YT_PREFILL !== '0') {
  setTimeout(loadCourses, 5e3); setInterval(loadCourses, 864e5).unref();
  setInterval(() => { prefillOne(); }, 60e3).unref();
}

const run = (cmd, args, cwd, ms) => new Promise((ok) => {
  const p = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  const t = setTimeout(() => p.kill('SIGTERM'), ms);
  p.on('close', (code) => { clearTimeout(t); ok({ code, out }); });
});

// 수집기 하나를 돌리고, 사이트 형식(courses)으로 바꿔 돌려줍니다.
async function runSource(src, q, m) {
  const dir = await mkdtemp(path.join(tmpdir(), 'tg-live-'));
  try {
    const r = await run(process.execPath, src.args(q, m).map((a) => (a.endsWith('.mjs') ? path.join(ROOT, a) : a)), dir, BUDGET + 25e3);
    const blocked = /차단|HTTP 403|HTTP 429|captcha/i.test(r.out);
    const files = (await readdir(path.join(dir, 'data')).catch(() => [])).filter((f) => f.endsWith('.json'));
    const tail = r.out.split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 300);
    if (!files.length) return { ok: false, blocked, courses: [], note: tail };
    const b = await run(process.execPath, [path.join(ROOT, 'scripts/build-prototype-data.mjs'), '--date', q.date, '--in', 'data', '--out', 'out'], dir, 30e3);
    if (b.code !== 0) return { ok: false, blocked, courses: [], note: 'build: ' + b.out.split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 300) };
    const day = JSON.parse(await readFile(path.join(dir, 'out', `real-${q.date}.json`), 'utf8'));
    const courses = day.courses.filter((c) => c.country === 'KR').map((c) => ({ ...c, area: areaOf(c, m) })).filter((c) => !q.region || c.area.startsWith(q.region));
    return { ok: !blocked, blocked, courses };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// 같은 나라·지역·날짜 요청은 한 번만 조회하고, 결과를 기다리는 사람 모두에게 흘려보냅니다.
const jobs = new Map(); // key -> { events: [], subs: Set, done, at }
const last = new Map(); // key -> { at, offers: [[ev, data]] } 1시간까지, 디스크에 쓰지 않음
const keyOf = (q) => `${q.country}|${q.region}|${q.date}`;
function job(q) {
  const key = keyOf(q);
  const old = jobs.get(key);
  if (old && Date.now() - old.at < TTL) return old;
  const j = { events: [], subs: new Set(), done: false, at: Date.now() };
  jobs.set(key, j);
  const emit = (ev, data) => { j.events.push([ev, data]); for (const s of j.subs) s(ev, data); };
  emit('plan', { sources: SOURCES.map((s) => s.name) });
  regionMap(q.date).then((m) => Promise.all(SOURCES.map(async (s) => {
    const t = Date.now();
    try {
      const r = await runSource(s, q, m);
      for (const c of r.courses) emit('offers', { course: { id: c.id, country: c.country, name: c.name, area: c.area, image: c.image, urls: c.urls }, offers: c.offers });
      emit('source', { source: s.name, ok: r.ok, blocked: r.blocked, courses: r.courses.length, ms: Date.now() - t, note: r.note });
    } catch (e) {
      emit('source', { source: s.name, ok: false, ms: Date.now() - t, note: String(e.message || e).slice(0, 300) });
    }
  }))).then(() => { j.done = true; last.set(key, { at: j.at, offers: j.events.filter(([ev]) => ev === 'offers') }); emit('done', {}); });
  return j;
}
setInterval(() => { for (const [k, j] of jobs) if (Date.now() - j.at > TTL) jobs.delete(k); for (const [k, l] of last) if (Date.now() - l.at > KEEP) last.delete(k); }, 60e3).unref();

function handle(req, res) {
  const u = new URL(req.url, 'http://x');
  const cors = { 'access-control-allow-origin': ORIGIN, vary: 'origin' };
  // 원가계산기 알파(비밀 주소, 2026-12-23 사용자 요청): /a/<CALC_ALPHA_KEY>/ 아래에서만 /opt/teegoda/alpha/calc 파일을 보여줘요.
  // 키는 GitHub Secrets → 서버 env 파일로만 오고, 코드·로그·공개 사이트에는 남기지 않아요. 키가 없거나 틀리면 그냥 404 예요.
  const AK = process.env.CALC_ALPHA_KEY || '';
  if (AK.length >= 20 && u.pathname.startsWith(`/a/${AK}`)) {
    const rest = u.pathname.slice(`/a/${AK}`.length);
    if (rest === '') { res.writeHead(301, { location: `/a/${AK}/` }); return res.end(); }
    const name = rest === '/' ? 'index.html' : rest.slice(1);
    const TYPE = { 'index.html': 'text/html; charset=utf-8', 'engine.mjs': 'text/javascript; charset=utf-8', 'fees.json': 'application/json', 'prices.json': 'application/json', 'list.html': 'text/html; charset=utf-8' };
    const file = path.join(ROOT, 'alpha', 'calc', name);
    if (!TYPE[name] || !existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPE[name], 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' });
    return res.end(readFileSync(file));
  }
  if (u.pathname === '/health') { res.writeHead(200, cors); return res.end('ok'); }
  // 상세 화면 '평점·후기' 탭: 유튜브 영상·네이버 블로그 후기 (server/reviews.mjs)
  if (u.pathname === '/reviews/has') { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(ytHas())); }
  if (u.pathname === '/reviews/stats') { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(ytStats())); }
  if (u.pathname === '/reviews') {
    const p = u.searchParams, q = { name: (p.get('name') || '').slice(0, 80), en: (p.get('en') || '').slice(0, 120), ja: (p.get('ja') || '').slice(0, 80), country: (p.get('country') || '').slice(0, 4) };
    if (!q.name) { res.writeHead(400, cors); return res.end(); }
    if (p.get('cached') === '1') { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify({ yt: ytCached(q) || [] })); }
    reviews(q).then((r) => { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(r)); })
      .catch(() => { res.writeHead(200, { ...cors, 'content-type': 'application/json' }); res.end('{"yt":[],"blog":[]}'); });
    return;
  }
  // 패키지 원가계산기(/calc/): 사용자가 넣은 상품 링크 한 개의 글자만 읽어 돌려줍니다(server/pkg.mjs).
  if (u.pathname === '/pkg') {
    readPackage((u.searchParams.get('url') || '').slice(0, 2000))
      .then((r) => { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(r)); })
      .catch(() => { res.writeHead(200, { ...cors, 'content-type': 'application/json' }); res.end('{"ok":false,"reason":"error"}'); });
    return;
  }
  // 원가계산기 항공 참고가(server/flight.mjs): 직항 우선 최근 검색가, 가는 편 + 오는 편.
  if (u.pathname === '/flight') {
    const p = u.searchParams;
    flightQuote({ from: (p.get('from') || 'ICN').toUpperCase(), to: (p.get('to') || '').toUpperCase(), dep: p.get('dep') || '', ret: p.get('ret') || '' })
      .then((r) => { res.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(r)); })
      .catch(() => { res.writeHead(200, { ...cors, 'content-type': 'application/json' }); res.end('{"ok":false,"reason":"error"}'); });
    return;
  }
  if (u.pathname !== '/live') { res.writeHead(404, cors); return res.end(); }
  const q = { country: u.searchParams.get('country') || '', region: u.searchParams.get('region') || '', date: u.searchParams.get('date') || '' };
  // 지금은 국내만 요청형으로 조회합니다(일본·동남아는 제휴·API 데이터를 저장해 두고 씁니다).
  if (q.country !== 'KR' || !/^\d{4}-\d{2}-\d{2}$/.test(q.date) || (q.region && !KR_REGIONS.includes(q.region.split('|')[0]))) {
    res.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
    res.write('event: plan\ndata: {"sources":[]}\n\nevent: done\ndata: {}\n\n');
    return res.end();
  }
  q.region = q.region.split('|')[0];
  res.writeHead(200, { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' });
  const send = (ev, data) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`);
  // 10분이 지난 조회라면: 1시간 안의 이전 결과를 먼저 보내고(cached, 조사 시각 포함) 새 조회를 이어서 흘려보냅니다.
  const prev = jobs.get(keyOf(q));
  const l = last.get(keyOf(q));
  if (!(prev && Date.now() - prev.at < TTL) && l && Date.now() - l.at < KEEP) {
    send('cached', { at: new Date(l.at).toISOString(), courses: l.offers.length });
    for (const [ev, data] of l.offers) send(ev, { ...data, cachedAt: new Date(l.at).toISOString() });
  }
  const j = job(q);
  for (const [ev, data] of j.events) send(ev, data);
  if (j.done) return res.end();
  const sub = (ev, data) => { send(ev, data); if (ev === 'done') { j.subs.delete(sub); res.end(); } };
  j.subs.add(sub);
  const ping = setInterval(() => res.write(': ping\n\n'), 20e3);
  req.on('close', () => { clearInterval(ping); j.subs.delete(sub); });
}
http.createServer(handle).listen(PORT, () => console.log(`live server :${PORT}`));
// Cloudflare SSL 모드가 Full 이면 443으로 들어와요. 자체 서명 인증서로 받습니다(Cloudflare ↔ 서버 구간 암호화).
const CERT = process.env.TLS_DIR || '/opt/teegoda/tls';
if (existsSync(`${CERT}/key.pem`)) https.createServer({ key: readFileSync(`${CERT}/key.pem`), cert: readFileSync(`${CERT}/cert.pem`) }, handle).listen(443, () => console.log('live server :443'));
