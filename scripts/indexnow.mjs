// 새 페이지 자동 알림(IndexNow): 실제 사이트의 sitemap.xml 에서 처음 보는 주소만 골라 네이버와 빙에 알려요.
// 구글은 IndexNow 를 지원하지 않아요. 규칙: https://www.indexnow.org/documentation , https://www.indexnow.org/faq
// 사용: node scripts/indexnow.mjs <state.json>   (기록 파일이 없으면 첫 실행으로 봐요)
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// 비밀번호가 아니에요. 사이트 주인인지 확인하도록 누구나 볼 수 있는 파일(/<열쇠>.txt)로 올리는 값이에요.
export const KEY = '9e649ed8d057ea060c049de8ad0a8578';
const SITE = 'https://teegoda.com/';
const ENGINES = { naver: 'https://searchadvisor.naver.com/indexnow', bing: 'https://www.bing.com/indexnow' };
const NAMES = { naver: '네이버', bing: '빙' };
const MAX = 1000; // 한 번에 보내는 주소 수(규칙상 한도는 10,000개)

export const writeKeyFile = (dir) => writeFile(`${dir}/${KEY}.txt`, KEY);

export const parseSitemap = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim().replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));

const isHub = (u) => /\/golf\/[a-z]{2}\/[^/]+-골프장\/$/.test(decodeURI(u));

// IndexNow 는 쓰기 전에 있던 주소를 몰아 보내는 용도가 아니라서, 첫 실행에는 새로 만든 지역 페이지만 보내요.
// known 에서는 주소를 지우지 않아요. 그날 가격이 없어 빠졌다가 돌아온 골프장을 새 주소로 보지 않으려고요.
export function plan(state, urls) {
  const known = new Set(state?.known);
  const fresh = state ? urls.filter((u) => !known.has(u)) : urls.filter(isHub);
  return {
    known: [...new Set([...known, ...urls])],
    pending: Object.fromEntries(Object.keys(ENGINES).map((e) => [e, [...new Set([...(state?.pending?.[e] ?? []), ...fresh])]])),
  };
}

export async function run(prev, { fetch: get = fetch } = {}) {
  const opt = () => ({ signal: AbortSignal.timeout(30000) });
  const keyLocation = `${SITE}${KEY}.txt`;
  const kr = await get(keyLocation, opt());
  if (!kr.ok || (await kr.text()).trim() !== KEY) return { state: prev, failed: false, log: [`열쇠 파일이 아직 사이트에 없어요(응답 ${kr.status}). 다음 배포 뒤에 보내요.`] };
  const sr = await get(`${SITE}sitemap.xml`, opt());
  const urls = sr.ok ? parseSitemap(await sr.text()) : [];
  if (!urls.length) throw new Error(`사이트맵을 읽지 못했어요(응답 ${sr.status})`);

  const state = plan(prev, urls);
  const log = [`사이트맵 주소 ${urls.length}개`];
  let failed = false;
  for (const [e, endpoint] of Object.entries(ENGINES)) {
    const urlList = state.pending[e].slice(0, MAX);
    if (!urlList.length) { log.push(`${NAMES[e]}: 새 주소 없음`); continue; }
    let status, note = '';
    try {
      const r = await get(endpoint, { ...opt(), method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation, urlList }) });
      status = r.status;
      note = (await r.text()).slice(0, 200);
    } catch (err) { note = err.message; }
    const ok = status === 200 || status === 202;
    if (ok) state.pending[e] = state.pending[e].slice(MAX);
    // 429(너무 잦음)·5xx·연결 실패는 다음 실행에 다시 보내요. 그 밖은 열쇠나 형식 문제라 사람이 봐야 해요.
    else if (status && status !== 429 && status < 500) failed = true;
    log.push(`${NAMES[e]}: 주소 ${urlList.length}개 ${ok ? '접수됨' : '접수 안 됨'} (응답 ${status ?? '없음'}${ok || !note ? '' : `, ${note}`})`);
  }
  return { state, failed, log };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv[2];
  const prev = await readFile(file, 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return null; throw e; });
  const { state, failed, log } = await run(prev);
  const at = new Date().toISOString();
  console.log(log.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${log.map((l) => `- ${l}`).join('\n')}\n`);
  if (state) {
    // 보낸 기록은 최근 200번만 남겨요.
    const sent = log.some((l) => l.includes('접수'));
    const history = [...(prev?.history ?? []), ...(sent ? [{ at, log }] : [])].slice(-200);
    await writeFile(file, JSON.stringify({ ...state, history }, null, 1));
  }
  if (failed) process.exitCode = 1;
}
