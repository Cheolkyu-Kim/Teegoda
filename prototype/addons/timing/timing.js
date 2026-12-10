/* 티고다 예약 타이밍 애드온: 국가 캐디가 "라운드 며칠 전에 잡으면 가격이 어땠나"를 말풍선으로 알려 줍니다.
 *
 * 숫자는 days/timing.json(scripts/timing/update.mjs 가 매일 수집 때 최근 4주 기록으로 다시 계산)에서 읽습니다.
 * 같은 골프장·예약처·시간대의 최저가를 8~14일 전 가격과 비교한 평균이라, 계절이 바뀌면 말도 따라 바뀝니다.
 * 결과 화면 건수 줄(.rhead) 바로 아래에 한 줄(접힘)로 나오고, 누르면 구간별 막대가 펼쳐집니다.
 * 떼기: embed-data.mjs 의 ADDON:timing 줄과 이 폴더를 지우면 됩니다. 스타일은 .tgt- 접두사, 전역은 window.TeegodaTiming 하나.
 */
(function () {
  'use strict';
  if (window.TeegodaTiming) return;
  window.TeegodaTiming = {};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const lang = () => { const l = (document.documentElement.lang || 'ko').slice(0, 2); return ['ko', 'ja', 'zh', 'en'].includes(l) ? l : 'ko'; };
  // 예약 타이밍은 나라와 상관없이 민트색 캐디(골프백 멘 초록 친구) 하나가 알려 줘요(사용자 요청 2026-12-10).
  const CADDIE_IMG = 'crew/vn.webp';
  const NAME = {
    ko: { KR: '대한민국', JP: '일본', TH: '태국', VN: '베트남', CN: '중국', MY: '말레이시아', PH: '필리핀', ID: '인도네시아', KH: '캄보디아', LA: '라오스', SG: '싱가포르', TW: '대만', AU: '호주', NZ: '뉴질랜드', US: '미국', AE: '아랍에미리트', MM: '미얀마' },
    en: { KR: 'Korea', JP: 'Japan', TH: 'Thailand', VN: 'Vietnam', CN: 'China', MY: 'Malaysia', PH: 'the Philippines', ID: 'Indonesia', KH: 'Cambodia', LA: 'Laos', SG: 'Singapore', TW: 'Taiwan', AU: 'Australia', NZ: 'New Zealand', US: 'the US', AE: 'the UAE', MM: 'Myanmar' },
    ja: { KR: '韓国', JP: '日本', TH: 'タイ', VN: 'ベトナム', CN: '中国', MY: 'マレーシア', PH: 'フィリピン', ID: 'インドネシア', KH: 'カンボジア', LA: 'ラオス', SG: 'シンガポール', TW: '台湾', AU: 'オーストラリア', NZ: 'ニュージーランド', US: 'アメリカ', AE: 'UAE', MM: 'ミャンマー' },
    zh: { KR: '韩国', JP: '日本', TH: '泰国', VN: '越南', CN: '中国', MY: '马来西亚', PH: '菲律宾', ID: '印度尼西亚', KH: '柬埔寨', LA: '老挝', SG: '新加坡', TW: '台湾', AU: '澳大利亚', NZ: '新西兰', US: '美国', AE: '阿联酋', MM: '缅甸' },
  };
  // 구간: [키, 이름(언어별)]. 'r' 은 기준(8~14일 전).
  const B = [['22', { ko: '22일+ 전', en: '22+ days before', ja: '22日以上前', zh: '22天以上前' }], ['15', { ko: '15~21일 전', en: '15–21 days before', ja: '15〜21日前', zh: '15–21天前' }], ['r', { ko: '8~14일 전', en: '8–14 days before', ja: '8〜14日前', zh: '8–14天前' }], ['5', { ko: '5~7일 전', en: '5–7 days before', ja: '5〜7日前', zh: '5–7天前' }], ['3', { ko: '3~4일 전', en: '3–4 days before', ja: '3〜4日前', zh: '3–4天前' }], ['2', { ko: '2일 전', en: '2 days before', ja: '2日前', zh: '2天前' }], ['1', { ko: '전날', en: 'the day before', ja: '前日', zh: '前一天' }], ['0', { ko: '당일 아침', en: 'same day', ja: '当日朝', zh: '当天早上' }]];
  const LO = { 22: 22, 15: 15, r: 8, 5: 5, 3: 3, 2: 2, 1: 1, 0: 0 };
  const bOf = (L) => (L >= 22 ? '22' : L >= 15 ? '15' : L >= 8 ? 'r' : L >= 5 ? '5' : L >= 3 ? '3' : String(L));
  const T = {
    title: { ko: '예약 타이밍', en: 'When to book', ja: '予約のタイミング', zh: '预订时机' },
    tr: { ko: '양도 티', en: 'Transferred tee times', ja: '譲渡枠', zh: '转让开球时间' },
    gen: { ko: '일반 예약', en: 'Regular bookings', ja: '通常予約', zh: '常规预订' },
    one: { ko: '같은 골프장·같은 예약처 최저가', en: 'Lowest price, same course and site', ja: '同じゴルフ場・同じ予約サイトの最安値', zh: '同一球场、同一网站的最低价' },
    trSrc: { ko: '골팡·이츠골프·그린라이트 등', en: 'Golfpang, Itsgolf, Greenlight…', ja: 'ゴルパン・イッツゴルフ・グリーンライト等', zh: 'Golfpang、Itsgolf、Greenlight 等' },
    genSrc: { ko: '티업·카카오골프·공식 홈페이지 등', en: 'TeeUp, Kakao Golf, official sites…', ja: 'ティーアップ・カカオゴルフ・公式サイト等', zh: 'TeeUp、Kakao Golf、官网等' },
    base: { ko: '기준', en: 'baseline', ja: '基準', zh: '基准' },
    down: { ko: '% 내림', en: '% cheaper', ja: '% 値下がり', zh: '% 降价' },
    up: { ko: '% 오름', en: '% pricier', ja: '% 値上がり', zh: '% 涨价' },
  };
  const t = (k) => T[k][lang()];
  // 받침 있으면 '은', 없으면 '는'
  const eun = (w) => { const ch = String(w).trim().slice(-1).charCodeAt(0); return ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 ? '은' : '는'; };
  const pct = (x) => `${x > 0 ? '+' : ''}${Math.round(x)}%`;
  // 문장(언어별). a: 구간 이름, p: 변화율(양수), n: N곳 중 1곳, c: 국가 이름, k: 종류(양도 티 등)
  const S = {
    drop: { ko: (o) => `${o.k ? o.k + eun(o.k) + ' ' : ''}${o.a}에 평균 ${o.p}% 더 내려갔어요.`, en: (o) => `${o.k ? o.k + ' got' : 'Prices got'} ${o.p}% cheaper on average by ${o.a}.`, ja: (o) => `${o.k ? o.k + 'は' : ''}${o.a}に平均${o.p}%下がりました。`, zh: (o) => `${o.k ? o.k : '价格'}在${o.a}平均又降了${o.p}%。` },
    rise: { ko: (o) => `${o.a}엔 평균 ${o.p}% 더 올랐어요. 일찍 잡은 쪽이 쌌어요`, en: (o) => `By ${o.a}, prices rose ${o.p}% on average. Booking early was cheaper`, ja: (o) => `${o.a}には平均${o.p}%上がりました。早めの予約が安かったです`, zh: (o) => `到${o.a}平均上涨${o.p}%，早订更便宜` },
    flat: { ko: (o) => `${o.c}${eun(o.c)} 날짜가 다가와도 가격이 거의 그대로였어요`, en: (o) => `In ${o.c}, prices barely changed as the date got closer`, ja: (o) => `${o.c}は日付が近づいても価格はほぼ変わりませんでした`, zh: (o) => `${o.c}临近日期价格几乎没有变化` },
    gone: { ko: (o) => ` 대신 ${o.n}곳 중 1곳꼴로 그 시간대가 마감됐어요.`, en: (o) => ` But about 1 in ${o.n} of those slots sold out.`, ja: (o) => ` ただし約${o.n}件に1件はその時間帯が埋まりました。`, zh: (o) => ` 但约每${o.n}个时段就有1个已订满。` },
    deal: { ko: (o) => `티업 '특가' 표시 티는 라운드 약 ${o.n}일 전부터 보였어요`, en: (o) => `TeeUp "special" tee times showed up about ${o.n} days ahead`, ja: (o) => `ティーアップの「特価」枠はラウンドの約${o.n}日前から出ていました`, zh: (o) => `TeeUp“特价”时段大约在${o.n}天前出现` },
    foot: { ko: (o) => `같은 골프장·예약처·시간대의 최저가를 8~14일 전 가격과 비교한 평균이에요. ${o.f}~${o.t} 매일 수집한 기록(최근 4주 티 날짜)으로 매일 다시 계산해요.`, en: (o) => `Average change in the lowest price for the same course, site and time slot vs. 8–14 days before. Based on daily collection ${o.f}–${o.t} (last 4 weeks of tee dates), recalculated every day.`, ja: (o) => `同じゴルフ場・予約サイト・時間帯の最安値を8〜14日前の価格と比べた平均です。${o.f}〜${o.t}の毎日の収集記録（直近4週間のラウンド日）で毎日再計算します。`, zh: (o) => `同一球场、网站、时段的最低价与8–14天前相比的平均变化。依据${o.f}–${o.t}每日采集的记录（最近4周的开球日期），每天重新计算。` },
  };
  const say = (k, o) => S[k][lang()](o);
  const CSS = `.tgt{margin:6px 0 10px;border:1px solid var(--line,#e3e8e5);border-radius:14px;background:#fff;font-size:13.5px}
.tgt>summary{list-style:none;display:flex;gap:10px;align-items:center;padding:8px 12px 8px 8px;cursor:pointer}
.tgt>summary::-webkit-details-marker{display:none}
.tgt-c{width:44px;height:44px;object-fit:contain;flex:none}
.tgt-b{flex:1;position:relative;background:var(--soft,#eef5f0);border-radius:12px;padding:7px 10px;line-height:1.4;color:#222}
.tgt-b:before{content:'';position:absolute;left:-6px;top:50%;margin-top:-6px;border:6px solid transparent;border-left:0;border-right-color:var(--soft,#eef5f0)}
.tgt-b b{display:block;font-size:11.5px;color:var(--green,#0d5c37);margin-bottom:1px}
.tgt-x{color:var(--sub,#777);flex:none;transition:transform .15s}.tgt[open] .tgt-x{transform:rotate(90deg)}
.tgt-d{padding:0 12px 10px;border-top:1px solid var(--line,#e3e8e5)}
.tgt-d h4{margin:10px 0 4px;font-size:13px}.tgt-d h4 small{font-weight:400;color:var(--sub,#777)}
.tgt-r{display:grid;grid-template-columns:76px 1fr 108px;align-items:center;gap:6px;margin:3px 0;font-size:12.5px}
.tgt-g{height:9px;background:var(--soft,#eef5f0);border-radius:5px;position:relative;overflow:hidden}
.tgt-g>u{position:absolute;top:0;bottom:0;right:50%;background:#e0603a;border-radius:5px}.tgt-g>s{position:absolute;top:0;bottom:0;left:50%;background:#9aa;border-radius:5px}
.tgt-g:after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;border-left:1px solid #bbb}
.tgt-v{text-align:right}.tgt-v small{color:var(--sub,#777)}.tgt-r.now{font-weight:700}
.tgt-d ul{margin:8px 0 0;padding-left:16px;line-height:1.5}.tgt-f{color:var(--sub,#777);font-size:11.5px;margin:8px 0 0;line-height:1.45}`;
  let data = null, loading = null;
  function load() {
    if (!loading) loading = fetch('days/timing.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => (data = d));
    return loading;
  }
  const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dnum = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
  // 지금(검색한 날짜까지 남은 날) 구간 대비, 더 기다렸을 때 구간의 변화(%)
  const rel = (g, from, to) => { const a = from === 'r' ? 0 : g[from]?.avg; const b = g[to]?.avg; return a == null || b == null ? null : (100 * ((1 + b / 100) / (1 + a / 100) - 1)); };
  const name = (k) => B.find(([x]) => x === k)[1][lang()];

  function headline(c, gs, lead) {
    const cur = bOf(lead);
    const later = B.map(([k]) => k).filter((k) => LO[k] < LO[cur] && k !== 'r' && k !== '0');
    let best = null;
    for (const [kind, g] of gs) for (const k of later) {
      const x = rel(g, cur, k);
      if (x == null || (g[k].n || 0) < 50) continue;
      if (!best || Math.abs(x) > Math.abs(best.x)) best = { kind, g, k, x };
    }
    const allFlat = gs.every(([, g]) => Object.values(g).every((v) => Math.abs(v.avg) < 1.5));
    if (allFlat) return say('flat', { c: NAME[lang()][c] || c });
    if (!best) return null;
    const k = gs.length > 1 ? t(best.kind) : '';
    if (best.x <= -2) {
      const gone = best.g[best.k].gone;
      return say('drop', { k, a: name(best.k), p: Math.round(-best.x) }) + (c === 'KR' && gone >= 8 ? say('gone', { n: Math.max(2, Math.round(100 / gone)) }) : '');
    }
    if (best.x >= 2) return say('rise', { a: name(best.k), p: Math.round(best.x) });
    return say('flat', { c: NAME[lang()][c] || c });
  }
  function rows(g, cur) {
    return B.filter(([k]) => k === 'r' || (g[k] && g[k].n >= 20)).map(([k, nm]) => {
      const v = k === 'r' ? { avg: 0 } : g[k];
      const w = Math.min(Math.abs(v.avg) * 2.6, 50);
      const bar = k === 'r' ? '' : v.avg < 0 ? `<u style="width:${w}%"></u>` : `<s style="width:${w}%"></s>`;
      const side = k === 'r' ? t('base') : v.avg <= 0 ? `${v.ch}${t('down')}` : `${v.pr}${t('up')}`;
      return `<div class="tgt-r${k === cur ? ' now' : ''}"><span>${esc(nm[lang()])}</span><div class="tgt-g">${bar}</div><span class="tgt-v">${k === 'r' ? '0%' : pct(v.avg)} <small>· ${esc(side)}</small></span></div>`;
    }).join('');
  }
  function render() {
    document.querySelectorAll('.tgt').forEach((e) => e.remove());
    const h = location.hash;
    if (!data || !h.startsWith('#results')) return;
    const q = new URLSearchParams(h.slice(8).replace(/^\?/, ''));
    const c = q.get('c'), d = q.get('d');
    if (!c || !d) return;
    const lead = dnum(d) - dnum(kst());
    if (lead < 1) return;
    const we = [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()) ? 'we' : 'wd';
    const gs = [['tr', data.groups[`${c}-${we}-tr`]], ['gen', data.groups[`${c}-${we}-gen`]]].filter(([, g]) => g && Object.keys(g).length >= 2);
    if (!gs.length) return;
    const msg = headline(c, gs, lead);
    if (!msg) return;
    const cur = bOf(lead);
    const l = lang();
    const md = (x) => (!x ? '' : l === 'en' ? new Date(`${x}T00:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : l === 'ko' ? `${+x.slice(5, 7)}월 ${+x.slice(8)}일` : `${+x.slice(5, 7)}月${+x.slice(8)}日`);
    const bullets = [];
    if (c === 'KR' && data.teeupDeal) bullets.push(say('deal', { n: Math.round(data.teeupDeal) }));
    const det = gs.map(([kind, g]) => `<h4>${esc(gs.length > 1 || c === 'KR' ? t(kind) : t('one'))}${c === 'KR' ? ` <small>(${esc(t(kind + 'Src'))})</small>` : ''}</h4>${rows(g, cur)}`).join('');
    const el = document.createElement('details');
    el.className = 'tgt'; el.setAttribute('translate', 'no');
    el.innerHTML = `<summary><img class="tgt-c" src="${CADDIE_IMG}" alt="" aria-hidden="true"><span class="tgt-b"><b>${esc(t('title'))}</b>${esc(msg)}</span><span class="tgt-x" aria-hidden="true">›</span></summary><div class="tgt-d">${det}${bullets.length ? `<ul>${bullets.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="tgt-f">${esc(say('foot', { f: md(data.since), t: md(data.asof) }))}</p></div>`;
    const rh = document.querySelector('main .rhead');
    if (rh) rh.insertAdjacentElement('afterend', el);
  }
  function init() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    let q = 0;
    const later = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => load().then(render)); };
    const rs = document.getElementById('rs');
    if (rs) new MutationObserver(later).observe(rs, { childList: true, characterData: true, subtree: true });
    new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    addEventListener('hashchange', later);
    later();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
