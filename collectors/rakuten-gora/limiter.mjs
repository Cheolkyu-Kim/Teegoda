// 라쿠텐 API 요청 간격 지킴이: 요청을 "보내는 시각"을 interval(기본 1.1초) 이상 벌리고,
// 응답을 기다리는 동안에는 다음 요청을 미리 보낼 수 있게(동시에 최대 concurrency개) 합니다.
// 라쿠텐 규칙(앱 ID당 1초에 1회 이하)은 그대로 지키면서, 응답이 느린(한 번에 몇 초) 플랜 검색을 기다리느라 노는 시간을 없앱니다.
// 429(요청 과다)를 받으면 slower()로 간격을 늘리고, 그 뒤 30번 연속 성공할 때마다 10%씩 원래 간격 쪽으로 되돌립니다.
// (2026-12-08 시험: 같은 앱 ID로 다른 수집이 동시에 돌 때만 429가 났고, 혼자일 때는 동시 대기 8개에서도 429 없음)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeLimiter({ interval = 1100, concurrency = 4 } = {}) {
  const base = Math.max(1000, interval);
  let gap = base;
  let okRun = 0;
  let next = 0;
  let active = 0;
  const waiters = [];
  let sent = 0;
  async function acquire() {
    while (active >= concurrency) await new Promise((r) => waiters.push(r));
    active++;
    const now = Date.now();
    const at = Math.max(now, next);
    next = at + gap;
    if (at > now) await sleep(at - now);
    sent++;
  }
  function release() {
    active--;
    const w = waiters.shift();
    if (w) w();
  }
  return {
    async run(fn) {
      await acquire();
      try { return await fn(); } finally { release(); }
    },
    slower() { okRun = 0; gap = Math.min(Math.round(gap * 1.5), 5000); return gap; },
    ok() { if (gap > base && ++okRun >= 30) { okRun = 0; gap = Math.max(base, Math.round(gap * 0.9)); } },
    get gap() { return gap; },
    get sent() { return sent; },
  };
}

// 라쿠텐 GORA API 한 번 호출(재시도 포함). 모든 시도가 limiter 를 거쳐 간격 규칙을 지킵니다.
export async function callGora(lim, { base, version, api, params, appId, accessKey, affiliateId, referer }) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), ...params });
  if (affiliateId) q.set('affiliateId', affiliateId);
  const headers = {};
  if (referer) {
    headers.Referer = referer.endsWith('/') ? referer : `${referer}/`;
    try { headers.Origin = new URL(referer).origin; } catch { /* Referer만 */ }
  }
  let last = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    let res;
    try {
      res = await lim.run(() => fetch(`${base}/${api}/${version}?${q}`, { headers, signal: AbortSignal.timeout(120000) }));
    } catch (e) {
      last = e.message; await sleep(3000 * (attempt + 1)); continue; // 네트워크 오류·시간 초과
    }
    if (res.status === 429) { const g = lim.slower(); last = '429'; console.warn(`429 요청 과다 → 간격 ${g}ms 로 늘림`); await sleep(5000 * (attempt + 1)); continue; }
    if (res.status >= 500) { last = String(res.status); await sleep(3000 * (attempt + 1)); continue; }
    if (res.status === 404) return { Items: [], pageCount: 0 }; // 해당 조건에 결과 없음
    if (!res.ok) throw new Error(`${api} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    lim.ok();
    return res.json();
  }
  throw new Error(`${api}: 요청 한도 초과 또는 서버 오류가 계속됩니다 (${last}).`);
}
