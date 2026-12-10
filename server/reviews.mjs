// 골프장 후기(영상·블로그) 조회: 상세 화면 '평점·후기' 탭이 부릅니다.
//
// 유튜브: YouTube Data API v3 (search.list 하루 100회 별도 한도, videos.list 는 1만 단위).
//   개발자 정책상 API 데이터는 최대 30일까지만 보관할 수 있어서, 골프장별 결과를 디스크에 30일 두고 그 뒤엔 다시 받습니다.
//   검색 한도가 작아서 이용자가 연 골프장만, 처음 열 때 한 번 검색합니다.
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
const NV_TTL = 36e5;
const N = 3;
// 네이버 하루 호출 상한(유료 전환 대비). 넘으면 그날은 블로그 칸을 비웁니다.
const NV_DAILY = Number(process.env.NAVER_DAILY_MAX || 3000);
let nvDay = '', nvCount = 0;

// 이름 핵심어: 골프장·컨트리클럽 같은 일반 단어를 빼고 남은 고유 부분
const GENERIC = /\s*(골프\s*클럽|골프\s*클럽|컨트리\s*클럽|골프\s*리조트|골프\s*앤\s*컨트리\s*클럽|골프\s*코스|골프장|리조트|클럽|CC|GC|C\.C|G\.C|Golf\s*(and|&)?\s*(Country)?\s*Club|Country\s*Club|Golf\s*Course|Golf\s*Resort|Golf|Resort|Club|ゴルフ|カントリー|倶楽部|クラブ)\s*/gi;
export const coreOf = (name) => (name || '').replace(/\(.*?\)/g, ' ').replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
const norm = (s) => (s || '').toLowerCase().replace(/<\/?b>/g, '').replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/[\s·\-_.,!?'"()[\]|｜:]/g, '');
const hasCore = (text, cores) => cores.some((k) => k && norm(text).includes(norm(k)));
const unb = (s) => (s || '').replace(/<\/?b>/g, '').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// 업체·홍보 글 판단(뒤로 미룸)과 내돈내산 후기(앞으로)
const BIZ = /(여행사|투어|tour|골프\s*여행|해외\s*골프|전문|에이전시|항공|패키지|예약\s*대행|부킹\s*대행|공식|협찬|체험단|원고료|제공\s*받|이벤트|광고|프로모션|특가|할인\s*코드|문의|카톡|상담)/i;
const OWN = /(내돈내산|내\s*돈\s*내\s*산|솔직\s*후기|직접|다녀|라운딩\s*후기|라운드\s*후기|후기)/;
export function rankBlogs(items, cores) {
  const ok = items.filter((x) => hasCore(`${x.title} ${x.description}`, cores));
  const score = (x) => { const t = `${x.title} ${x.description} ${x.bloggername}`; return (BIZ.test(t) ? 10 : 0) - (/내돈내산|내\s*돈\s*내\s*산/.test(t) ? 3 : 0) - (OWN.test(t) ? 1 : 0); };
  return ok.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => a.s - b.s || a.i - b.i).map(({ x }) => x);
}

const iso8601 = (d) => { const m = (d || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return ''; const [h, mi, s] = [+m[1] || 0, +m[2] || 0, +m[3] || 0]; return (h ? `${h}:${String(mi).padStart(2, '0')}` : `${mi}`) + `:${String(s).padStart(2, '0')}`; };

async function youtube(q) {
  if (!YT_KEY) return [];
  const cores = [coreOf(q.name), coreOf(q.en), coreOf(q.ja).split(' ')[0]].filter((k) => k && k.length >= 2);
  const search = async (query, lang) => {
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    Object.entries({ part: 'snippet', type: 'video', maxResults: '15', q: query, relevanceLanguage: lang, safeSearch: 'moderate', key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u); if (!r.ok) throw new Error(`youtube search ${r.status}`);
    return (await r.json()).items || [];
  };
  // 한국어 영상을 먼저, 일본 골프장은 일본어 영상으로 채웁니다.
  let items = (await search(`${q.name} 골프`, 'ko')).filter((v) => hasCore(v.snippet.title, cores));
  if (items.length < N && q.country === 'JP' && q.ja) items = items.concat((await search(`${q.ja} ゴルフ`, 'ja')).filter((v) => hasCore(v.snippet.title, cores)));
  const seen = new Set(); items = items.filter((v) => !seen.has(v.id.videoId) && seen.add(v.id.videoId)).slice(0, N);
  if (!items.length) return [];
  const u = new URL('https://www.googleapis.com/youtube/v3/videos');
  Object.entries({ part: 'contentDetails,status', id: items.map((v) => v.id.videoId).join(','), key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
  const det = new Map(((await (await fetch(u)).json()).items || []).map((v) => [v.id, v]));
  // 임베드가 막힌 영상은 뺍니다.
  return items.filter((v) => det.get(v.id.videoId)?.status?.embeddable !== false).map((v) => ({ id: v.id.videoId, title: unb(v.snippet.title), ch: unb(v.snippet.channelTitle), dur: iso8601(det.get(v.id.videoId)?.contentDetails?.duration) }));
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

export async function reviews(q) {
  const key = `${q.country}|${q.name}`;
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const now = Date.now();
    const ytHit = yt[key] && now - yt[key].at < YT_TTL ? yt[key].v : null;
    const nvHit = nv.has(key) && now - nv.get(key).at < NV_TTL ? nv.get(key).v : null;
    const [a, b] = await Promise.all([
      ytHit ? ytHit : youtube(q).then((v) => { yt[key] = { at: now, v }; try { if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true }); writeFileSync(ytFile, JSON.stringify(yt)); } catch {} return v; }).catch((e) => (console.error(e.message), [])),
      nvHit ? nvHit : (KK_KEY ? kakao(q) : naver(q)).then((v) => { nv.set(key, { at: now, v }); return v; }).catch((e) => (console.error(e.message), [])),
    ]);
    return { yt: a, blog: b };
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
