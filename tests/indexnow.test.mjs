import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { KEY, writeKeyFile, parseSitemap, plan, run } from '../scripts/indexnow.mjs';

const S = 'https://teegoda.com/';
const hub = `${S}${encodeURI('golf/th/방콕-골프장/')}`;
const course = `${S}${encodeURI('golf/th/타이CC-방콕/')}`;
const course2 = `${S}${encodeURI('golf/th/새골프장-방콕/')}`;
const xml = (urls) => `<urlset>${urls.map((u) => `<url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('')}</urlset>`;
// 가짜 인터넷: 사이트맵·열쇠 파일은 정해 둔 값을, 검색엔진은 정해 둔 응답 코드를 돌려주고 받은 내용을 기록해요.
const net = (urls, { key = KEY, codes = {} } = {}) => {
  const posts = [];
  const f = async (url, opt = {}) => {
    if (opt.method === 'POST') {
      const host = new URL(url).host;
      posts.push({ host, body: JSON.parse(opt.body) });
      const code = codes[host] ?? 200;
      if (code === 'down') throw new Error('연결 실패');
      return new Response('', { status: code });
    }
    return url.endsWith('.txt') ? new Response(key ?? '', { status: key == null ? 404 : 200 }) : new Response(xml(urls));
  };
  return { f, posts };
};
const NAVER = 'searchadvisor.naver.com', BING = 'www.bing.com';

test('열쇠 파일은 사이트 맨 위에 <열쇠>.txt 로 만들어져요', async () => {
  const dir = await mkdtemp(`${tmpdir()}/inow-`);
  await writeKeyFile(dir);
  assert.match(KEY, /^[a-zA-Z0-9-]{8,128}$/);
  assert.equal(await readFile(`${dir}/${KEY}.txt`, 'utf8'), KEY);
});

test('사이트맵 주소를 읽고 &amp; 를 되돌려요', () => {
  assert.deepEqual(parseSitemap(xml([S, `${S}a?x=1&y=2`])), [S, `${S}a?x=1&y=2`]);
});

test('첫 실행은 지역 페이지만 보내고 나머지는 이미 있던 주소로 적어 둬요', () => {
  const s = plan(null, [S, hub, course]);
  assert.deepEqual(s.pending, { naver: [hub], bing: [hub] });
  assert.deepEqual(s.known, [S, hub, course]);
});

test('그다음부터는 처음 보는 주소만 보내요', () => {
  const s = plan({ known: [S, hub, course], pending: { naver: [], bing: [] } }, [S, hub, course, course2]);
  assert.deepEqual(s.pending, { naver: [course2], bing: [course2] });
});

test('빠졌다가 다시 나온 주소는 다시 보내지 않아요', () => {
  let s = plan({ known: [S, course], pending: { naver: [], bing: [] } }, [S]);
  s = plan(s, [S, course]);
  assert.deepEqual(s.pending, { naver: [], bing: [] });
});

test('새 주소가 없으면 검색엔진에 아무것도 보내지 않아요', async () => {
  const { f, posts } = net([S]);
  await run({ known: [S], pending: { naver: [], bing: [] } }, { fetch: f });
  assert.equal(posts.length, 0);
});

test('네이버와 빙에 host·key·urlList 를 보내고, 받아들이면 대기 목록을 비워요', async () => {
  const { f, posts } = net([S, course], { codes: { [BING]: 202 } });
  const { state, failed } = await run({ known: [S], pending: { naver: [], bing: [] } }, { fetch: f });
  assert.deepEqual(posts.map((p) => p.host), [NAVER, BING]);
  assert.deepEqual(posts[0].body, { host: 'teegoda.com', key: KEY, keyLocation: `${S}${KEY}.txt`, urlList: [course] });
  assert.deepEqual(state.pending, { naver: [], bing: [] });
  assert.equal(failed, false);
});

test('한쪽이 잠시 거절하거나 연결이 안 되면 그쪽만 다음 실행으로 미뤄요', async () => {
  for (const code of [429, 503, 'down']) {
    const { f } = net([S, course], { codes: { [NAVER]: code } });
    const { state, failed } = await run({ known: [S], pending: { naver: [], bing: [] } }, { fetch: f });
    assert.deepEqual(state.pending, { naver: [course], bing: [] });
    assert.equal(failed, false);
  }
});

test('열쇠·형식 문제로 거절되면 실패로 알리고 주소는 남겨 둬요', async () => {
  const { f } = net([S, course], { codes: { [NAVER]: 403 } });
  const { state, failed } = await run({ known: [S], pending: { naver: [], bing: [] } }, { fetch: f });
  assert.deepEqual(state.pending.naver, [course]);
  assert.equal(failed, true);
});

test('열쇠 파일이 아직 사이트에 없으면 보내지 않고 기록도 그대로 둬요', async () => {
  for (const key of [null, '<html>홈</html>']) {
    const { f, posts } = net([S, course], { key });
    const r = await run(null, { fetch: f });
    assert.equal(posts.length, 0);
    assert.equal(r.state, null);
  }
});

test('한 번에 보내는 주소 수에는 한도가 있고 나머지는 다음에 보내요', async () => {
  const many = Array.from({ length: 1200 }, (_, i) => `${S}golf/jp/c${i}/`);
  const { f, posts } = net([S, ...many]);
  const { state } = await run({ known: [S], pending: { naver: [], bing: [] } }, { fetch: f });
  assert.equal(posts[0].body.urlList.length, 1000);
  assert.equal(state.pending.naver.length, 200);
});

test('사이트맵이 비어 있으면 멈춰요', async () => {
  const { f } = net([]);
  await assert.rejects(run(null, { fetch: f }), /사이트맵/);
});
