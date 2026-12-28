// 골프장 후기(영상·블로그) 조회: 상세 화면 '평점·후기' 탭이 부릅니다.
//
// 유튜브: YouTube Data API v3 (search.list 하루 100회 별도 한도, videos.list 는 1만 단위).
//   개발자 정책상 API 데이터는 최대 30일까지만 보관할 수 있어서, 골프장별 결과를 디스크에 30일 두고 그 뒤엔 다시 받습니다.
//   검색 한도(하루 약 100회)는 이용자가 처음 연 골프장과, 남는 몫으로 미리 채우기(베트남·태국 먼저)에 씁니다.
//   한국어 이름으로 모자라면 영어(일본은 일본어) 이름으로도 찾고, 최근 3년 영상만 고릅니다.
// 네이버 블로그: 네이버 검색 API(블로그). 약관상 결과를 저장(캐시 포함)할 수 없어서 디스크에 쓰지 않고,
//   같은 골프장 요청이 몰릴 때만 메모리에서 1시간 함께 씁니다. 제목·요약은 <b> 강조 태그만 빼고 받은 그대로 보냅니다.
// 고르기: 제목(블로그는 제목·요약)에 골프장 이름 핵심어가 실제로 들어간 것만 남깁니다.
//   블로그는 내돈내산·직접 다녀온 후기를 앞에, 여행사·업체 홍보·협찬·체험단·이벤트 글을 뒤로 보냅니다.
// 키: YOUTUBE_API_KEY, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET (GitHub 비밀값 → 배포 때 서버 환경 파일). 없으면 그 칸은 빈 목록.
// 네이버 키는 개발자센터 키(openapi.naver.com)와 API HUB 키(NAVER_API_HUB=1, naveropenapi.apigw.ntruss.com) 둘 다 받습니다.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const YT_KEY = process.env.YOUTUBE_API_KEY || '';
const NV_ID = process.env.NAVER_CLIENT_ID || '';
const NV_SECRET = process.env.NAVER_CLIENT_SECRET || '';
const NV_HUB = process.env.NAVER_API_HUB === '1';
const KK_KEY = process.env.KAKAO_REST_KEY || '';
const DIR = process.env.REVIEWS_DIR || '/opt/teegoda/cache';
const YT_TTL = 30 * 864e5 - 36e5; // 30일보다 조금 짧게
const YT_EMPTY_TTL = 14 * 864e5; // 영상이 없던 곳은 2주 뒤 다시 찾기
const YT_VER = 4; // 4: 제목 맞추기 고침(12-28) · 3: 해외 골프장은 현지어·일본어·중국어로도 찾음(12-26 사용자) // 검색 방식이 바뀌면 올립니다(예전 방식으로 '없음'이 된 곳은 다시 찾음)
const NV_TTL = 36e5;
const N = 3;
// 네이버 하루 호출 상한(유료 전환 대비). 넘으면 그날은 블로그 칸을 비웁니다.
const NV_DAILY = Number(process.env.NAVER_DAILY_MAX || 3000);
let nvDay = '', nvCount = 0;

// 이름 핵심어: 골프장·컨트리클럽 같은 일반 단어를 빼고 남은 고유 부분
const GENERIC = /\s*(골프\s*클럽|골프\s*클럽|컨트리\s*클럽|골프\s*리조트|골프\s*앤\s*컨트리\s*클럽|골프\s*코스|골프장|리조트|클럽|CC|GC|C\.C|G\.C|Golf\s*(and|&)?\s*(Country)?\s*Club|Country\s*Club|Golf\s*Course|Golf\s*Resort|Golf|Resort|Club|ゴルフ|カントリー|倶楽部|クラブ)\s*/gi;
export const coreOf = (name) => (name || '').replace(/\(.*?\)/g, ' ').replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
const norm = (s) => (s || '').toLowerCase().replace(/<\/?b>/g, '').replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/[\s·\-_.,!?'"()[\]|｜:]/g, '');
// 제목 맞추기(12-28 고침): 예전엔 이름에서 '골프·리조트'만 빼고 남은 글자를 한 덩어리로 찾아서, 'Royal Hills Golf Resort & Spa' 는
// 'royalhills&spa' 가 제목에 그대로 있어야 했습니다(→ 'Royal Hills Golf Resort Review' 를 놓침). 이제 고유 단어마다 따로 찾고(순서 무관),
// '& · and · the · spa · villas · links · residences · 앤 · 더' 같은 군더더기는 빼며, 베트남어 성조 표시(Phú Quốc)는 지우고 맞춥니다.
// 고유 단어가 짧으면(합쳐 10글자 미만, 예: Mae Jo·Lake View) 다른 곳과 헷갈리지 않게 예전처럼 붙어 있어야 맞다고 봅니다.
const unb = (s) => (s || '').replace(/<\/?b>/g, '').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const FILL = new Set(['the', 'and', '&', 'at', 'of', 'spa', 'villas', 'villa', 'links', 'residence', 'residences', 'sports', 'sport', 'natural', 'hotel', 'resorts', '앤', '더', '디', '스파', '빌라스', '빌라', '링크스', '레지던스', '레지던시스', '스포츠', '내추럴', '호텔', '골프', '리조트', '클럽', '컨트리클럽', '코스']);
const fold = (s) => unb(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/đ/gi, 'd').toLowerCase();
export const coreWords = (k) => fold(k).split(/[\s·\-_.,!?'"()[\]|｜:/+]+/).flatMap((w) => w.split(/(?=&)|(?<=&)/)).filter((w) => w && !FILL.has(w) && !/^[a-z0-9&]$/.test(w));
export const hasCore = (text, cores) => {
  const t = norm(fold(text));
  return cores.some((k) => {
    const ws = coreWords(k); if (!ws.length) return false;
    const joined = ws.map(norm).join('');
    // 짧은 영문 이름(Udon·Mae Jo)은 도시 이름과 헷갈리지 않게 바로 뒤에 golf·cc·resort 같은 말이 붙은 경우만 맞다고 봅니다.
    if (joined.length < 10) return /[a-z]/.test(joined) ? new RegExp(joined.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(golf|gc|cc|country|resort|club|sports|골프|ゴルフ|カントリー)').test(t) : t.includes(joined);
    return ws.every((w) => t.includes(norm(w)));
  });
};

// 업체·홍보 글 판단(뒤로 미룸)과 내돈내산 후기(앞으로)
const BIZ = /(여행사|투어|tour|골프\s*여행|해외\s*골프|전문|에이전시|항공|패키지|예약\s*대행|부킹\s*대행|공식|협찬|체험단|원고료|제공\s*받|이벤트|광고|프로모션|특가|할인\s*코드|문의|카톡|상담)/i;
const OWN = /(내돈내산|내\s*돈\s*내\s*산|솔직\s*후기|직접|다녀|라운딩\s*후기|라운드\s*후기|후기)/;
export function rankBlogs(items, cores) {
  const ok = items.filter((x) => hasCore(`${x.title} ${x.description}`, cores));
  const score = (x) => { const t = `${x.title} ${x.description} ${x.bloggername}`; return (BIZ.test(t) ? 10 : 0) - (/내돈내산|내\s*돈\s*내\s*산/.test(t) ? 3 : 0) - (OWN.test(t) ? 1 : 0); };
  return ok.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => a.s - b.s || a.i - b.i).map(({ x }) => x);
}

const iso8601 = (d) => { const m = (d || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return ''; const [h, mi, s] = [+m[1] || 0, +m[2] || 0, +m[3] || 0]; return (h ? `${h}:${String(mi).padStart(2, '0')}` : `${mi}`) + `:${String(s).padStart(2, '0')}`; };

// 유튜브 검색 한도: search.list 1회 = 100단위, 하루 1만 단위(태평양 시간 자정에 초기화) → 하루 약 100회. 전부 미리 채우기에 씁니다(사용자 결정).
// 한도가 떨어지면 이용자가 연 골프장도 검색하지 않고, "영상 없음"으로 저장하지도 않습니다(다음 날 다시 찾음).
const YT_DAILY = Number(process.env.YT_DAILY_SEARCH || 100);
const YT_RESERVE = Number(process.env.YT_RESERVE || 0);
const YT_YEARS = 3; // 비교적 최신 영상만(최근 3년)
const ptDay = () => new Date(Date.now() - 8 * 36e5).toISOString().slice(0, 10);
const quota = { day: '', used: 0, out: false };
const qDay = () => { const d = ptDay(); if (quota.day !== d) Object.assign(quota, { day: d, used: 0, out: false }); return quota; };
export const ytLeft = () => { const z = qDay(); return z.out ? 0 : Math.max(0, YT_DAILY - z.used); };

// 검색어 순서: 한국어 이름 → 영어 이름 → (일본) 일본어 이름. 영상 N개가 차면 멈춥니다.
// 해외(한국·일본 밖) 골프장은 영어 이름으로 현지어(태국어·베트남어 등)·일본어·중국어 영상도 찾습니다(제목에 골프장 이름이 들어간 것만 남김).
const LOCAL_LANG = { TH: 'th', VN: 'vi', KH: 'km', LA: 'lo', ID: 'id', MY: 'ms', PH: 'tl', CN: 'zh-Hans', TW: 'zh-Hant' };
export function ytQueries(q) {
  const out = [{ q: `${q.name} 골프`, lang: 'ko' }];
  const en = q.en && coreOf(q.en).length >= 3 ? (/golf/i.test(q.en) ? q.en : `${q.en} golf`) : '';
  if (en) out.push({ q: en, lang: q.country === 'JP' ? 'ja' : 'en' });
  if (q.country === 'JP' && q.ja) out.push({ q: `${q.ja} ゴルフ`, lang: 'ja' });
  if (en && q.country !== 'JP' && q.country !== 'KR') {
    const langs = [LOCAL_LANG[q.country], 'ja', 'zh-Hans'].filter((l, i, a) => l && a.indexOf(l) === i);
    for (const l of langs) out.push({ q: en, lang: l });
  }
  return out;
}

async function youtube(q, { maxSearch = 6, skip = 0 } = {}) {
  if (!YT_KEY) return [];
  const cores = [coreOf(q.name), coreOf(q.en), coreOf(q.ja).split(' ')[0]].filter((k) => k && k.length >= 2);
  const after = new Date(Date.now() - YT_YEARS * 365 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
  const search = async (query, lang) => {
    if (!ytLeft()) throw new Error('youtube quota left 0');
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    Object.entries({ part: 'snippet', type: 'video', maxResults: '15', q: query, relevanceLanguage: lang, publishedAfter: after, safeSearch: 'moderate', key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
    qDay().used++;
    const r = await fetch(u);
    if (r.status === 403) quota.out = true;
    if (!r.ok) throw new Error(`youtube search ${r.status}`);
    return (await r.json()).items || [];
  };
  let items = [];
  const seen = new Set();
  for (const s of ytQueries(q).slice(skip, skip + maxSearch)) {
    for (const v of await search(s.q, s.lang)) if (hasCore(v.snippet.title, cores) && !seen.has(v.id.videoId) && seen.add(v.id.videoId)) items.push(v);
    if (items.length >= N) break;
  }
  items = items.slice(0, N);
  if (!items.length) return [];
  const u = new URL('https://www.googleapis.com/youtube/v3/videos');
  Object.entries({ part: 'contentDetails,status', id: items.map((v) => v.id.videoId).join(','), key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
  const det = new Map(((await (await fetch(u)).json()).items || []).map((v) => [v.id, v]));
  // 임베드가 막힌 영상은 뺍니다.
  return items.filter((v) => det.get(v.id.videoId)?.status?.embeddable !== false).map((v) => ({ id: v.id.videoId, title: unb(v.snippet.title), ch: unb(v.snippet.channelTitle), dur: iso8601(det.get(v.id.videoId)?.contentDetails?.duration), date: (v.snippet.publishedAt || '').slice(0, 10) }));
}

async function naver(q) {
  if (!NV_ID || !NV_SECRET) return [];
  const today = new Date().toISOString().slice(0, 10); if (nvDay !== today) { nvDay = today; nvCount = 0; }
  if (++nvCount > NV_DAILY) return [];
  const cores = [coreOf(q.name)].filter((k) => k && k.length >= 2);
  const base = NV_HUB ? 'https://naveropenapi.apigw.ntruss.com/search/v1/blog' : 'https://openapi.naver.com/v1/search/blog.json';
  const headers = NV_HUB ? { 'X-NCP-APIGW-API-KEY-ID': NV_ID, 'X-NCP-APIGW-API-KEY': NV_SECRET } : { 'X-Naver-Client-Id': NV_ID, 'X-Naver-Client-Secret': NV_SECRET };
  const u = new URL(base); u.searchParams.set('query', `${q.name} 후기`); u.searchParams.set('display', '30'); u.searchParams.set('sort', 'sim'); if (NV_HUB) u.searchParams.set('format', 'json');
  const r = await fetch(u, { headers }); if (!r.ok) throw new Error(`naver blog ${r.status}`);
  const items = rankBlogs((await r.json()).items || [], cores).slice(0, N);
  const d = (s) => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}.` : '');
  return items.map((x) => ({ title: unb(x.title), desc: unb(x.description), link: x.link, by: unb(x.bloggername), date: d(x.postdate) }));
}

// 카카오(다음) 검색 API: 블로그·카페 글(티스토리·다음·네이버 블로그 포함), 썸네일 제공, 무료(하루 각 3만 회).
// 키가 있으면 네이버 대신 이걸 씁니다. 결과는 네이버와 같이 디스크에 쓰지 않고 메모리에 1시간만 둡니다.
async function kakao(q) {
  const cores = [coreOf(q.name)].filter((k) => k && k.length >= 2);
  const get = async (kind) => {
    const u = new URL(`https://dapi.kakao.com/v2/search/${kind}`); u.searchParams.set('query', `${q.name} 후기`); u.searchParams.set('size', '30'); u.searchParams.set('sort', 'accuracy');
    const r = await fetch(u, { headers: { Authorization: `KakaoAK ${KK_KEY}` } }); if (!r.ok) throw new Error(`kakao ${kind} ${r.status}`);
    return ((await r.json()).documents || []).map((x) => ({ title: x.title, description: x.contents, link: x.url, bloggername: x.blogname || x.cafename, thumb: x.thumbnail, dt: x.datetime, kind }));
  };
  const [b, c] = await Promise.all([get('blog').catch(() => []), get('cafe').catch(() => [])]);
  const seen = new Set();
  const items = rankBlogs([...b, ...c], cores).filter((x) => !seen.has(x.link) && seen.add(x.link)).slice(0, 5);
  return items.map((x) => ({ title: unb(x.title), desc: unb(x.description), link: x.link, by: unb(x.bloggername), date: (x.dt || '').slice(0, 10).replace(/-/g, '.') + (x.dt ? '.' : ''), thumb: x.thumb || '', kind: x.kind === 'cafe' ? '카페' : '블로그', src: 'kakao' }));
}

// 유튜브: 디스크 30일 / 네이버·카카오: 메모리 1시간
const ytFile = `${DIR}/youtube.json`;
let yt = {}; try { yt = JSON.parse(readFileSync(ytFile, 'utf8')); } catch {}
const nv = new Map();
const inflight = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of nv) if (now - v.at > NV_TTL) nv.delete(k); for (const k of Object.keys(yt)) if (now - yt[k].at > YT_TTL) delete yt[k]; }, 6e5).unref();

const ytFresh = (e, now = Date.now()) => !!e && (e.v.length ? now - e.at < YT_TTL : e.ver === YT_VER && now - e.at < YT_EMPTY_TTL);
const ytSave = () => { try { if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true }); writeFileSync(ytFile, JSON.stringify(yt)); } catch {} };
// 저장된 영상만(검색 안 함): 상세를 열 때 가격 탭 위 썸네일 줄에 씁니다. 저장된 기록이 없으면 null.
export function ytCached(q) { const e = yt[`${q.country}|${q.name}`]; return ytFresh(e) ? e.v : null; }
// 영상이 있는 골프장 목록("나라|이름")만: 소개 페이지(/golf/…) 빌드가 '평점·영상 후기 보기' 버튼을 영상 있는 곳에만 붙일 때 씁니다.
export function ytHas() { const now = Date.now(); return Object.entries(yt).filter(([, e]) => e.v.length && ytFresh(e, now)).map(([k]) => k); }
async function ytGet(q, opt) {
  const key = `${q.country}|${q.name}`;
  if (ytFresh(yt[key])) return yt[key].v;
  // 예전 방식으로 '영상 없음'이 된 곳은 제목 맞추기가 바뀌어서(4) 처음부터 다시 찾습니다.
  const v = await youtube(q, opt);
  yt[key] = { at: Date.now(), v, ver: YT_VER }; ytSave();
  return v;
}

export async function reviews(q) {
  const key = `${q.country}|${q.name}`;
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const now = Date.now();
    const nvHit = nv.has(key) && now - nv.get(key).at < NV_TTL ? nv.get(key).v : null;
    const [a, b] = await Promise.all([
      ytGet(q).catch((e) => (console.error(e.message), yt[key]?.v || [])),
      nvHit ? nvHit : (KK_KEY ? kakao(q) : naver(q)).then((v) => { nv.set(key, { at: now, v }); return v; }).catch((e) => (console.error(e.message), [])),
    ]);
    return { yt: a, blog: b };
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// 미리 채우기: 이용자 몫을 남긴 검색 한도로, 아직 영상 기록이 없는 골프장을 1분에 한 곳씩 찾습니다.
// 순서: 겨울 성수기 동남아(베트남·태국 먼저) → 그 밖의 동남아 → 나머지. 같은 나라 안에서는 티타임 많은 곳부터.
export const PREFILL_ORDER = ['VN', 'TH', 'PH', 'MY', 'KH', 'LA', 'ID', 'SG'];
export function prefillQueue(courses) {
  const rank = (c) => { const i = PREFILL_ORDER.indexOf(c.country); return i < 0 ? PREFILL_ORDER.length + (c.country === 'KR' || c.country === 'JP' ? 1 : 0) : i; };
  return courses.filter((c) => c && c.name && c.country).map((c) => ({ name: c.name, en: c.nameEn || '', ja: c.nameJa || '', country: c.country, n: c.offerCount || 0, r: rank(c) }))
    .sort((a, b) => a.r - b.r || b.n - a.n);
}
let COURSES = [];
export function setCourses(list) { COURSES = prefillQueue(list); }
let busy = false;
export async function prefillOne() {
  if (busy || !YT_KEY || ytLeft() <= YT_RESERVE) return null;
  const q = COURSES.find((c) => !ytFresh(yt[`${c.country}|${c.name}`]) && !inflight.has(`${c.country}|${c.name}`));
  if (!q) return null;
  busy = true;
  try { return await ytGet(q); } catch (e) { console.error('prefill', e.message); return null; } finally { busy = false; }
}

// 집계: 나라별 골프장 수, 영상 찾기를 마친 곳, 영상이 있는 곳.
export function ytStats() {
  const now = Date.now(), by = {};
  for (const c of COURSES) {
    const e = yt[`${c.country}|${c.name}`], s = (by[c.country] ??= { courses: 0, checked: 0, withVideos: 0 });
    s.courses++; if (ytFresh(e, now)) { s.checked++; if (e.v.length) s.withVideos++; }
  }
  return { at: new Date().toISOString(), quotaDay: qDay().day, searchesUsed: quota.used, quotaOut: quota.out, byCountry: by };
}
