// 티고다 실시간 추가 조회 서버 (AWS Lightsail 서울). 프로토콜은 server/README.md.
// 요청이 오면 국내 예약처 수집기를 동시에 돌리고, 예약처 하나가 끝날 때마다 그 결과를 사이트 형식으로 바꿔
// 같은 지역 골프장만 흘려보냅니다. 결과는 임시 폴더에서 바로 지우고, 같은 요청을 묶으려고 메모리에 10분만 둡니다.
// 실행: PORT=8080 ALLOW_ORIGIN=https://teegoda.com node server/live.mjs
import http from 'node:http';
import https from 'node:https';
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = Number(process.env.PORT || 8080);
const ORIGIN = process.env.ALLOW_ORIGIN || 'https://teegoda.com';
const TTL = 10 * 60e3;
const KR_REGIONS = ['경기남부', '경기북부', '충청북부', '충청남부', '경상북부', '경상남부', '전라북부', '전라남부', '강원서부', '강원동부', '제주'];

// 예약처별 수집기. 저장형(제휴·API) 데이터는 사이트가 이미 가지고 있으니 여기서는 국내 비제휴처만 조회합니다.
// 골프락(회원 로그인)은 요청형 조회에도 넣지 않습니다.
const SOURCES = [
  { name: '티스캐너', args: (q) => ['collectors/teescanner/fetch.mjs', '--date', q.date, ...(q.region ? ['--area', q.region] : [])] },
  { name: '티업', args: (q) => ['collectors/teeup/fetch.mjs', '--date', q.date] },
  { name: '골팡', args: (q) => ['collectors/golfpang/fetch.mjs', '--date', q.date, '--kind', 'booking'] },
  { name: '골팡 조인', args: (q) => ['collectors/golfpang/fetch.mjs', '--date', q.date, '--kind', 'join'] },
  { name: '이츠골프', args: (q) => ['collectors/itsgolf/fetch.mjs', '--date', q.date] },
  { name: '골프몬', args: (q) => ['collectors/golfmon/fetch.mjs', '--date', q.date] },
  { name: '공식 홈페이지', args: (q) => ['collectors/official/fetch.mjs', '--date', q.date] },
];

const run = (cmd, args, cwd, ms) => new Promise((ok) => {
  const p = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  const t = setTimeout(() => p.kill('SIGTERM'), ms);
  p.on('close', (code) => { clearTimeout(t); ok({ code, out }); });
});

// 수집기 하나를 돌리고, 사이트 형식(courses)으로 바꿔 돌려줍니다.
async function runSource(src, q) {
  const dir = await mkdtemp(path.join(tmpdir(), 'tg-live-'));
  try {
    const r = await run(process.execPath, src.args(q).map((a) => (a.endsWith('.mjs') ? path.join(ROOT, a) : a)), dir, 8 * 60e3);
    const blocked = /차단|HTTP 403|HTTP 429|captcha/i.test(r.out);
    const files = (await readdir(path.join(dir, 'data')).catch(() => [])).filter((f) => f.endsWith('.json'));
    const tail = r.out.split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 300);
    if (!files.length) return { ok: false, blocked, courses: [], note: tail };
    const b = await run(process.execPath, [path.join(ROOT, 'scripts/build-prototype-data.mjs'), '--date', q.date, '--in', 'data', '--out', 'out'], dir, 60e3);
    if (b.code !== 0) return { ok: false, blocked, courses: [], note: 'build: ' + b.out.split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 300) };
    const day = JSON.parse(await readFile(path.join(dir, 'out', `real-${q.date}.json`), 'utf8'));
    const courses = day.courses.filter((c) => c.country === 'KR' && (!q.region || (c.area || '').startsWith(q.region)));
    return { ok: !blocked, blocked, courses };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// 같은 나라·지역·날짜 요청은 한 번만 조회하고, 결과를 기다리는 사람 모두에게 흘려보냅니다.
const jobs = new Map(); // key -> { events: [], subs: Set, done, at }
function job(q) {
  const key = `${q.country}|${q.region}|${q.date}`;
  const old = jobs.get(key);
  if (old && Date.now() - old.at < TTL) return old;
  const j = { events: [], subs: new Set(), done: false, at: Date.now() };
  jobs.set(key, j);
  const emit = (ev, data) => { j.events.push([ev, data]); for (const s of j.subs) s(ev, data); };
  emit('plan', { sources: SOURCES.map((s) => s.name) });
  Promise.all(SOURCES.map(async (s) => {
    const t = Date.now();
    try {
      const r = await runSource(s, q);
      for (const c of r.courses) emit('offers', { course: { id: c.id, country: c.country, name: c.name, area: c.area, image: c.image, urls: c.urls }, offers: c.offers });
      emit('source', { source: s.name, ok: r.ok, blocked: r.blocked, courses: r.courses.length, ms: Date.now() - t, note: r.note });
    } catch (e) {
      emit('source', { source: s.name, ok: false, ms: Date.now() - t, note: String(e.message || e).slice(0, 300) });
    }
  })).then(() => { j.done = true; emit('done', {}); });
  return j;
}
setInterval(() => { for (const [k, j] of jobs) if (Date.now() - j.at > TTL) jobs.delete(k); }, 60e3).unref();

function handle(req, res) {
  const u = new URL(req.url, 'http://x');
  const cors = { 'access-control-allow-origin': ORIGIN, vary: 'origin' };
  if (u.pathname === '/health') { res.writeHead(200, cors); return res.end('ok'); }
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
