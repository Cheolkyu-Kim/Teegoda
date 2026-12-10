/* 티고다 골프장 날씨 애드온
 *
 * 검색한 날짜의 골프장 현지 날씨 예보(노르웨이 기상청 MET Norway, CC BY 4.0)를 카드·상세·기간표에 작게 붙입니다.
 * 데이터: weather/<날짜>.json  { pts: { "37.3,127.6": [최고°, 최저°, 날씨, 낮 강수mm, 낮 최대 풍속m/s] } }
 *   - scripts/weather.mjs 가 3시간마다 받아 만듭니다. 지점 = 골프장 좌표(ll, 없으면 대략 위치 wp)를 소수 1자리(약 10km)로 묶은 것.
 *   - 예보는 약 9일 앞까지라, 그 뒤 날짜는 아무것도 그리지 않습니다(상세에서만 한 줄 안내).
 * 쓰는 법: 화면은 TeegodaWx.slot(c, 날짜, 'card'|'detail'|'mini') 로 빈 자리만 그리고, 그린 뒤 TeegodaWx.paint() 를 부릅니다.
 *   paint 가 필요한 날짜 파일을 받아(날짜당 한 번) 자리를 채웁니다. 애드온이 없으면 자리 자체가 안 생겨요.
 * 떼기: embed-data.mjs 의 ADDON:weather 줄과 이 폴더를 지우면 됩니다. 스타일은 .wx 접두사, 전역은 window.TeegodaWx 하나뿐.
 */
(function () {
  'use strict';
  if (window.TeegodaWx) return;
  const lang = () => (document.documentElement.lang || 'ko').slice(0, 2);
  const ICON = { s: '☀️', p: '⛅', c: '☁️', r: '🌧️', n: '🌨️', t: '⛈️' };
  const NAME = {
    ko: { s: '맑음', p: '구름 조금', c: '흐림', r: '비', n: '눈', t: '뇌우' },
    en: { s: 'Sunny', p: 'Partly cloudy', c: 'Cloudy', r: 'Rain', n: 'Snow', t: 'Thunderstorm' },
    ja: { s: '晴れ', p: '晴れ時々曇り', c: '曇り', r: '雨', n: '雪', t: '雷雨' },
    zh: { s: '晴', p: '多云', c: '阴', r: '雨', n: '雪', t: '雷雨' },
  };
  const T = {
    ko: { hi: '최고', lo: '최저', rain: '낮 강수', wind: '바람', far: '날씨 예보는 라운드 약 9일 전부터 보여요', src: '날씨 예보', wx: '날씨', area: '지역 기준' },
    en: { hi: 'High', lo: 'Low', rain: 'Daytime rain', wind: 'Wind', far: 'Weather forecast appears about 9 days before', src: 'Weather forecast', wx: 'Weather', area: 'area forecast' },
    ja: { hi: '最高', lo: '最低', rain: '日中の降水', wind: '風', far: '天気予報は約9日前から表示されます', src: '天気予報', wx: '天気', area: '地域の予報' },
    zh: { hi: '最高', lo: '最低', rain: '白天降水', wind: '风', far: '天气预报约在9天前显示', src: '天气预报', wx: '天气', area: '地区预报' },
  };
  const tr = () => T[lang()] || T.ko, nm = (k) => (NAME[lang()] || NAME.ko)[k] || '';
  const key = (c) => { const p = c && (c.ll || c.wp); return p ? `${(+p[0]).toFixed(1)},${(+p[1]).toFixed(1)}` : ''; };
  const byDate = new Map(); // date → {pts} | 'load' | 'none'
  let index = null, idxP = null;
  const base = () => (window.TG_WX_BASE || 'weather/');
  function loadIndex() {
    if (!idxP) idxP = fetch(base() + 'index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => (index = j || { dates: [] }));
    return idxP;
  }
  async function load(d) {
    if (byDate.has(d)) return;
    byDate.set(d, 'load');
    const ix = await loadIndex();
    if (!ix.dates.includes(d)) { byDate.set(d, 'none'); return; }
    try { const r = await fetch(`${base()}${d}.json`); byDate.set(d, r.ok ? await r.json() : 'none'); } catch { byDate.set(d, 'none'); }
  }
  const get = (c, d) => { const v = byDate.get(d); return v && v.pts ? v.pts[key(c)] || null : null; };

  function html(w, kind, wa) {
    const [hi, lo, cat, mm, wind] = w, t = tr();
    const ic = `<span class="wx-i" aria-hidden="true">${ICON[cat] || ''}</span>`;
    if (kind === 'mini') return `${ic}${hi}°`;
    if (kind === 'detail') {
      return `${ic}<b>${nm(cat)}</b> <span class="nw">${hi}°/${lo}°</span>${mm >= 0.1 ? ` · <span class="nw">${t.rain} ${mm}mm</span>` : ''}${wind != null ? ` · <span class="nw">${t.wind} ${wind}m/s</span>` : ''}${wa ? ` <small class="wx-a">(${t.area})</small>` : ''}`;
    }
    // 카드(사진 왼쪽 위 배지, 오른쪽 위는 국가·왼쪽 아래는 사진 출처): 아이콘 + 최고/최저. 비가 1mm 이상이면 양, 바람이 7m/s 이상이면 바람을 덧붙여요(공에 영향이 큰 날만).
    return `${ic}${hi}°/${lo}°${mm >= 1 ? ` ${Math.round(mm)}mm` : ''}${wind >= 7 ? ` 💨${wind}m/s` : ''}`;
  }
  function title(w) { const [hi, lo, cat, mm, wind] = w, t = tr(); return `${t.wx}: ${nm(cat)}, ${t.hi} ${hi}° ${t.lo} ${lo}°${mm >= 0.1 ? `, ${t.rain} ${mm}mm` : ''}${wind != null ? `, ${t.wind} ${wind}m/s` : ''}`; }

  function slot(c, d, kind) { const k = key(c); if (!k || !d) return ''; return `<span class="wx wx-${kind || 'card'}" data-wk="${k}" data-wd="${d}" data-wt="${kind || 'card'}"${c.wa ? ' data-wa="1"' : ''}></span>`; }
  let pending = 0;
  function paint(root) {
    const els = (root || document).querySelectorAll('.wx[data-wk]');
    const need = new Set();
    for (const el of els) {
      const d = el.dataset.wd, v = byDate.get(d);
      if (v === undefined) { need.add(d); continue; }
      if (v === 'load') continue;
      const w = v && v.pts ? v.pts[el.dataset.wk] : null;
      if (w) { if (el.dataset.on !== '1') { el.innerHTML = html(w, el.dataset.wt, el.dataset.wa === '1'); el.title = title(w); el.dataset.on = '1'; credit(); } }
      else if (el.dataset.wt === 'detail' && v === 'none' && index && index.dates.length && d > index.dates[index.dates.length - 1]) { el.innerHTML = `<span class="wx-far">${tr().far}</span>`; el.dataset.on = '1'; }
      else el.dataset.on = '0';
    }
    for (const d of need) { pending++; load(d).finally(() => { pending--; paint(); }); }
  }
  let credited = false;
  function credit() {
    if (credited) return; const f = document.getElementById('credit'); if (!f) return; credited = true;
    const p = document.createElement('p'); p.className = 'credit wx-credit'; p.style.margin = '4px 0 0';
    p.innerHTML = `${tr().src}: <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)`;
    f.after(p);
  }
  const CSS = `.wx:empty{display:none}.wx{white-space:nowrap;font-variant-numeric:tabular-nums}
.wx-card{position:absolute;left:8px;top:8px;z-index:2;padding:3px 10px 3px 8px;border-radius:999px;background:rgba(255,255,255,.93);color:#1d2b22;font-size:13px;font-weight:700;line-height:20px;box-shadow:0 2px 8px -2px #0005;pointer-events:none}
.wx-i{margin-right:2px;font-size:1.05em}
.wx-detail{display:block;margin-top:2px;white-space:normal}.wx-detail b{font-weight:600;margin-right:2px}
.wx-mini{display:block;font-size:11px;font-weight:500;color:var(--sub,#667);margin-top:1px}
.wx-far,.wx-a{color:var(--sub,#778);font-size:12.5px}`;
  const st = document.createElement('style'); st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
  window.TeegodaWx = { slot, paint, load, get, key };
})();
