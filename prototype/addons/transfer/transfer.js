/* 티고다 골프장 차량(대절) 애드온 — 시안
 *
 * 붙이기: 페이지에 아래 한 줄을 넣고, 버튼을 놓을 자리에서
 *   TeegodaTransfer.button({...}) 으로 버튼 HTML을 받거나 TeegodaTransfer.open({...}) 을 호출.
 *     <script src="addons/transfer/transfer.js" defer></script>
 * 떼기: 위 script 한 줄과 버튼 호출부를 지우고 addons/transfer 폴더를 삭제. 다른 코드는 이 파일에 의존하지 않음.
 *
 * 스타일은 모두 .tgx- 접두사, 전역은 window.TeegodaTransfer 하나뿐.
 * RATES 의 가격은 공개 판매가(2026-12-02 확인)를 참고한 "샘플 예상가"이며 실제 계약 원가가 아님.
 */
(function () {
  'use strict';
  if (window.TeegodaTransfer) return;

  // ---- 샘플 요금표 (차량 1대, 왕복, 유류비·톨비 포함, KRW) ----
  // 구역: 숙소~골프장 편도 거리. A ≤40km, B ≤75km, C ≤110km
  const RATES = {
    TH: {
      label: '태국',
      zones: [{ id: 'A', max: 40 }, { id: 'B', max: 75 }, { id: 'C', max: 110 }],
      cars: [
        { id: 'sedan', name: '승용차', model: '도요타 알티스·캠리급', pax: 3, bags: 2, price: { A: 74000, B: 84000, C: 96000 } },
        { id: 'suv', name: 'SUV', model: '도요타 포추너급', pax: 4, bags: 3, price: { A: 82000, B: 92000, C: 105000 } },
        { id: 'van', name: '밴', model: '도요타 커뮤터 VIP', pax: 8, bags: 8, price: { A: 92000, B: 104000, C: 119000 } },
        { id: 'premium', name: '프리미엄', model: '도요타 알파드', pax: 4, bags: 4, price: { A: 210000, B: 235000, C: 260000 } }
      ],
      overtime: 9000, // 시간당 (약 200바트)
      bench: [
        { who: '클룩 방콕 8시간 차량투어 · 이코노미', price: 92900, note: '100km 제한' },
        { who: '몽키트래블 랏프라오→라차캄 18홀 · 승용차', price: 102675, note: '' }
      ]
    }
  };
  const WAIT = { 18: 6, 27: 7, 36: 9 }; // 홀 수별 포함 대기 시간
  const SPEED = 45; // 시내 평균 km/h (예상 이동시간 계산용)

  const won = n => n.toLocaleString('ko-KR') + '원';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };

  const CSS = `
.tgx-btn{display:inline-flex;align-items:center;gap:8px;border:1.5px dashed var(--green,#0f6b3e);background:transparent;color:var(--green,#0f6b3e);border-radius:10px;padding:9px 14px;font:700 14px/1.2 inherit;cursor:pointer;min-height:40px}
.tgx-btn:hover{background:color-mix(in srgb,var(--green,#0f6b3e) 8%,transparent)}
.tgx-btn svg{width:20px;height:20px;flex:none}
.tgx-scrim{position:fixed;inset:0;z-index:1000;background:#0008;display:flex;align-items:flex-end;justify-content:center}
@media(min-width:760px){.tgx-scrim{align-items:center;padding:24px}}
.tgx{--tl:light-dark(#e1e7e2,#24342b);--tc:light-dark(#fff,#15201a);--ts:light-dark(#5a6b60,#9db0a3);--tsoft:light-dark(#e7f3ec,#173325);color-scheme:light dark;background:var(--tc);color:light-dark(#0f1a14,#e8efe9);width:min(720px,100%);max-height:92svh;overflow:auto;border-radius:18px 18px 0 0;box-shadow:0 20px 60px #0006;font:15px/1.5 "Noto Sans KR",system-ui,sans-serif}
@media(min-width:760px){.tgx{border-radius:18px}}
.tgx *{box-sizing:border-box;min-width:0}
.tgx-hd{position:sticky;top:0;z-index:2;background:var(--tc);display:flex;gap:12px;align-items:flex-start;padding:18px 20px 12px;border-bottom:1px solid var(--tl)}
.tgx-hd h2{margin:0;font-size:20px;letter-spacing:-.02em}
.tgx-hd p{margin:2px 0 0;color:var(--ts);font-size:14px}
.tgx-x{margin-left:auto;border:0;background:var(--tsoft);border-radius:10px;width:40px;height:40px;font-size:20px;cursor:pointer;color:inherit;flex:none}
.tgx-flag{display:inline-block;font-size:12px;font-weight:700;background:#ffd23f;color:#3a2d00;border-radius:6px;padding:1px 7px;margin-left:6px;vertical-align:3px}
.tgx-bd{padding:6px 20px 20px}
.tgx-sec{padding:14px 0;border-bottom:1px solid var(--tl)}
.tgx-sec:last-child{border-bottom:0}
.tgx-sec h3{margin:0 0 10px;font-size:15px}
.tgx-route{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center}
.tgx-dot{width:12px;height:12px;border-radius:50%;border:3px solid var(--green,#0f6b3e);background:var(--tc)}
.tgx-dot.end{background:var(--green,#0f6b3e)}
.tgx-line{width:2px;height:22px;background:var(--tl);margin-left:5px}
.tgx-route b{font-size:15px}
.tgx-route .t{white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700}
.tgx-route .s{color:var(--ts);font-size:13px}
.tgx-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.tgx-seg{display:flex;border:1px solid var(--tl);border-radius:10px;overflow:hidden}
.tgx-seg button{border:0;background:transparent;color:inherit;padding:8px 14px;cursor:pointer;font:inherit;min-height:40px}
.tgx-seg button[aria-pressed=true]{background:light-dark(#0f1a14,#e8efe9);color:var(--tc);font-weight:700}
.tgx-in{flex:1 1 220px;border:1px solid var(--tl);background:transparent;color:inherit;border-radius:10px;padding:9px 12px;font:inherit;font-size:16px;min-height:42px}
.tgx-step{display:flex;align-items:center;gap:10px;border:1px solid var(--tl);border-radius:10px;padding:4px 6px 4px 12px}
.tgx-step span{font-size:14px;color:var(--ts)}
.tgx-step b{min-width:1.5em;text-align:center;font-variant-numeric:tabular-nums}
.tgx-step button{width:34px;height:34px;border:0;border-radius:8px;background:var(--tsoft);color:inherit;font-size:18px;cursor:pointer}
.tgx-step button:disabled{opacity:.35;cursor:default}
.tgx-cars{display:grid;gap:8px}
.tgx-car{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;border:1.5px solid var(--tl);background:transparent;color:inherit;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit}
.tgx-car[aria-pressed=true]{border-color:var(--green,#0f6b3e);background:var(--tsoft)}
.tgx-car:disabled{opacity:.45;cursor:not-allowed}
.tgx-car svg{width:64px;height:30px}
.tgx-car .n{font-weight:700}
.tgx-car .m{font-size:13px;color:var(--ts)}
.tgx-car .p{font-weight:900;font-size:17px;white-space:nowrap;text-align:right}
.tgx-car .pp{font-size:12px;color:var(--ts);font-weight:400;display:block}
.tgx-rec{font-size:11px;font-weight:700;background:var(--green,#0f6b3e);color:#fff;border-radius:5px;padding:1px 6px;margin-left:6px;vertical-align:2px}
.tgx-inc{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:4px 20px;margin:0;padding:0;list-style:none;font-size:14px}
.tgx-inc li::before{content:"✓ ";color:var(--green,#0f6b3e);font-weight:700}
.tgx-inc li.no::before{content:"– ";color:var(--ts)}
.tgx-bench{font-size:13px;color:var(--ts);margin:10px 0 0;display:grid;gap:2px}
.tgx-bench s{white-space:nowrap}
.tgx-ft{position:sticky;bottom:0;background:var(--tc);border-top:1px solid var(--tl);padding:12px 20px calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:12px;align-items:center}
.tgx-tot{font-size:13px;color:var(--ts)}
.tgx-tot b{display:block;font-size:22px;color:light-dark(#0f1a14,#e8efe9);font-weight:900;white-space:nowrap}
.tgx-go{margin-left:auto;border:0;border-radius:12px;background:#ffd23f;color:#3a2d00;font:900 16px/1 inherit;padding:0 22px;min-height:50px;cursor:pointer}
.tgx-go:disabled{opacity:.5;cursor:default}
.tgx-done{text-align:center;padding:36px 20px 28px}
.tgx-done h3{font-size:20px;margin:10px 0 6px}
.tgx-done p{color:var(--ts);margin:0 auto;max-width:44ch}
.tgx-warn{font-size:13px;color:#d6402b;margin:8px 0 0}
`;

  const carSvg = id => {
    const body = id === 'van' || id === 'premium'
      ? '<path d="M4 22V10c0-3 2-6 6-6h30c6 0 10 4 14 10l4 4c2 1 2 2 2 4v0H4z"/>'
      : id === 'suv'
        ? '<path d="M4 22v-7c0-2 1-3 3-3l8-6h22l10 6c4 0 9 1 9 4v6H4z"/>'
        : '<path d="M4 22v-5c0-2 1-3 3-3l9-7h20l11 7c5 0 9 1 9 4v4H4z"/>';
    return `<svg viewBox="0 0 64 30" aria-hidden="true"><g fill="currentColor" opacity=".85">${body}</g><circle cx="16" cy="23" r="5" fill="currentColor"/><circle cx="48" cy="23" r="5" fill="currentColor"/><circle cx="16" cy="23" r="2" fill="var(--tc,#fff)"/><circle cx="48" cy="23" r="2" fill="var(--tc,#fff)"/></svg>`;
  };

  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style'); s.id = 'tgx-style'; s.textContent = CSS; document.head.appendChild(s);
  }

  function zoneOf(R, km) { return (R.zones.find(z => km <= z.max) || null); }

  function quote(o) {
    const R = RATES[o.country]; if (!R) return null;
    const z = zoneOf(R, o.distanceKm); if (!z) return null;
    const drive = Math.round(o.distanceKm / SPEED * 60 / 5) * 5;
    const wait = WAIT[o.holes] || 6;
    const cars = R.cars.map(c => {
      const n = Math.max(Math.ceil(o.players / c.pax), Math.ceil(o.bags / c.bags));
      const full = c.price[z.id] * n;
      return { ...c, n, total: o.trip === 'one' ? Math.round(full * 0.6 / 100) * 100 : full };
    });
    const best = cars.filter(c => c.id !== 'premium').sort((a, b) => a.total - b.total)[0];
    return { R, z, drive, wait, cars, best };
  }

  function open(opts) {
    style();
    const o = Object.assign({ country: 'TH', course: '골프장', area: '', distanceKm: 40, date: '', teeTime: '07:00', holes: 18, players: 2, bags: null, pickup: '', trip: 'round' }, opts || {});
    if (o.bags == null) o.bags = o.players;
    let pick = null, picked = false, done = false;
    const scrim = document.createElement('div'); scrim.className = 'tgx-scrim';
    scrim.innerHTML = '<div class="tgx" role="dialog" aria-modal="true" aria-labelledby="tgx-h"></div>';
    const box = scrim.firstChild;
    const prevFocus = document.activeElement;
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); prevFocus && prevFocus.focus && prevFocus.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });

    function render() {
      const q = quote(o);
      if (!q) { box.innerHTML = `<div class="tgx-hd"><div><h2 id="tgx-h">차량 예약</h2><p>이 지역은 아직 차량 서비스를 준비 중이에요.</p></div><button class="tgx-x" aria-label="닫기">×</button></div>`; box.querySelector('.tgx-x').onclick = close; return; }
      if (!picked || !q.cars.find(c => c.id === pick)) pick = q.best.id;
      const car = q.cars.find(c => c.id === pick);
      const tee = toMin(o.teeTime);
      const leave = tee - q.drive - 40; // 티오프 40분 전 도착
      const back = tee + q.wait * 60 - 60; // 라운드+식사 뒤 출발(대기 시간 안)
      if (done) {
        box.innerHTML = `<div class="tgx-done"><svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#0f6b3e"/><path d="M14 25l7 7 13-15" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></svg><h3>차량 예약 요청이 접수됐어요</h3><p>${esc(o.course)} · ${esc(o.date)} ${esc(o.teeTime)} 티오프, ${esc(car.name)} ${car.n}대. 기사 배정이 끝나면 카카오톡으로 기사 연락처와 차량 번호를 보내드려요.</p><p class="tgx-warn">시안 화면이에요. 실제로 예약되거나 결제되지 않아요.</p><p style="margin-top:18px"><button class="tgx-go">닫기</button></p></div>`;
        box.querySelector('.tgx-go').onclick = close; return;
      }
      const sum = q.cars.filter(c => c.n === 1);
      box.innerHTML = `
<div class="tgx-hd"><div><h2 id="tgx-h">골프장 왕복 차량<span class="tgx-flag">시안 · 샘플 가격</span></h2><p>${esc(o.course)}${o.area ? ' · ' + esc(o.area) : ''} · ${esc(o.date)} ${esc(o.teeTime)} 티오프 · ${o.holes}홀</p></div><button class="tgx-x" aria-label="닫기">×</button></div>
<div class="tgx-bd">
 <div class="tgx-sec">
  <h3>이동 일정</h3>
  <div class="tgx-route">
   <span class="tgx-dot"></span><div><b>${esc(o.pickup || '숙소')}</b> <span class="s">픽업</span></div><span class="t">${hm(leave)}</span>
   <span class="tgx-line"></span><span class="s">약 ${o.distanceKm}km · ${q.drive}분 · 티오프 40분 전 도착</span><span></span>
   <span class="tgx-dot end"></span><div><b>${esc(o.course)}</b> <span class="s">기사 대기 ${q.wait}시간 포함</span></div><span class="t">${o.teeTime}</span>
   ${o.trip === 'round' ? `<span class="tgx-line"></span><span class="s">라운드·식사 후 같은 차량으로 복귀</span><span></span>
   <span class="tgx-dot"></span><div><b>${esc(o.pickup || '숙소')}</b> <span class="s">도착 예정</span></div><span class="t">${hm(back + q.drive)}</span>` : ''}
  </div>
 </div>
 <div class="tgx-sec">
  <h3>픽업 장소와 인원</h3>
  <div class="tgx-row" style="margin-bottom:10px">
   <div class="tgx-seg" role="group" aria-label="이용 방식"><button data-trip="round" aria-pressed="${o.trip === 'round'}">왕복 + 대기</button><button data-trip="one" aria-pressed="${o.trip === 'one'}">골프장까지 편도</button></div>
   <input class="tgx-in" id="tgx-pickup" placeholder="호텔 이름 또는 주소" value="${esc(o.pickup)}" autocomplete="off">
  </div>
  <div class="tgx-row">
   <div class="tgx-step"><span>인원</span><button data-k="players" data-d="-1" ${o.players <= 1 ? 'disabled' : ''} aria-label="인원 줄이기">−</button><b>${o.players}</b><button data-k="players" data-d="1" ${o.players >= 16 ? 'disabled' : ''} aria-label="인원 늘리기">+</button></div>
   <div class="tgx-step"><span>골프백</span><button data-k="bags" data-d="-1" ${o.bags <= 0 ? 'disabled' : ''} aria-label="골프백 줄이기">−</button><b>${o.bags}</b><button data-k="bags" data-d="1" ${o.bags >= 16 ? 'disabled' : ''} aria-label="골프백 늘리기">+</button></div>
   <div class="tgx-seg" role="group" aria-label="홀 수">${[18, 27, 36].map(h => `<button data-holes="${h}" aria-pressed="${o.holes === h}">${h}홀</button>`).join('')}</div>
  </div>
 </div>
 <div class="tgx-sec">
  <h3>차종 <span class="s" style="font-weight:400;color:var(--ts);font-size:13px">· 인원과 골프백에 맞춰 대수 자동 계산</span></h3>
  <div class="tgx-cars">${q.cars.map(c => `
   <button class="tgx-car" data-car="${c.id}" aria-pressed="${c.id === pick}">${carSvg(c.id)}
    <span><span class="n">${esc(c.name)}${c.n > 1 ? ' ×' + c.n + '대' : ''}${c.id === q.best.id ? '<span class="tgx-rec">추천</span>' : ''}</span><span class="m" style="display:block">${esc(c.model)} · 1대 최대 ${c.pax}명 · 골프백 ${c.bags}개</span></span>
    <span class="p">${won(c.total)}<span class="pp">1인 ${won(Math.round(c.total / o.players / 100) * 100)}</span></span>
   </button>`).join('')}</div>
 </div>
 <div class="tgx-sec">
  <h3>포함 / 불포함</h3>
  <ul class="tgx-inc">
   <li>유류비·고속도로 통행료</li><li>${o.trip === 'round' ? `골프장 대기 ${q.wait}시간 (${o.holes}홀 기준)` : '골프장 하차까지'}</li>
   <li>골프백 적재, 호텔 로비 픽업</li><li>기사 연락처 카톡 안내</li>
   <li class="no">초과 대기 시간당 ${won(q.R.overtime)} (현장 결제)</li><li class="no">기사 팁, 주차비</li>
  </ul>
  ${q.R.bench.length ? `<div class="tgx-bench"><span>같은 조건 타사 판매가 (2026-12-02 확인, 승용 1대)</span>${q.R.bench.map(b => `<span>${esc(b.who)} <s>${won(b.price)}</s>${b.note ? ' · ' + esc(b.note) : ''}</span>`).join('')}</div>` : ''}
 </div>
</div>
<div class="tgx-ft"><div class="tgx-tot">${esc(car.name)}${car.n > 1 ? ' ' + car.n + '대' : ''} · ${o.trip === 'round' ? '왕복' : '편도'} · ${q.z.id}구역<b>${won(car.total)}</b></div><button class="tgx-go" ${o.pickup.trim() ? '' : 'disabled'}>${o.pickup.trim() ? '차량 예약 요청' : '픽업 장소를 입력하세요'}</button></div>`;

      box.querySelector('.tgx-x').onclick = close;
      box.querySelectorAll('[data-trip]').forEach(b => b.onclick = () => { o.trip = b.dataset.trip; render(); });
      box.querySelectorAll('[data-holes]').forEach(b => b.onclick = () => { o.holes = +b.dataset.holes; render(); });
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { o[b.dataset.k] = Math.max(b.dataset.k === 'players' ? 1 : 0, o[b.dataset.k] + +b.dataset.d); render(); });
      box.querySelectorAll('[data-car]').forEach(b => b.onclick = () => { pick = b.dataset.car; picked = true; render(); });
      const inp = box.querySelector('#tgx-pickup');
      inp.oninput = () => { o.pickup = inp.value; const g = box.querySelector('.tgx-go'); g.disabled = !o.pickup.trim(); g.textContent = o.pickup.trim() ? '차량 예약 요청' : '픽업 장소를 입력하세요'; box.querySelectorAll('.tgx-route b').forEach((el, i) => { if (i !== 1) el.textContent = o.pickup || '숙소'; }); };
      box.querySelector('.tgx-go').onclick = () => { done = true; render(); box.scrollTop = 0; };
    }
    render();
    document.body.appendChild(scrim);
    const f = box.querySelector('#tgx-pickup') || box.querySelector('.tgx-x'); f && f.focus();
    return { close };
  }

  // 카드 안에 넣을 버튼. 해당 국가 요금표가 없으면 빈 문자열(= 버튼 안 보임)
  function button(opts) {
    style();
    if (!RATES[opts && opts.country] || !zoneOf(RATES[opts.country], opts.distanceKm)) return '';
    const q = quote(Object.assign({ players: 2, bags: 2, holes: 18, trip: 'round' }, opts));
    return `<button type="button" class="tgx-btn" data-tgx='${esc(JSON.stringify(opts))}'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 16V9l3-4h10l4 4h1v7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>골프장 왕복 차량 추가 · ${won(q.best.total)}부터</button>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.tgx-btn[data-tgx]');
    if (b) { try { open(JSON.parse(b.dataset.tgx)); } catch (err) { /* 잘못된 데이터면 무시 */ } }
  });

  window.TeegodaTransfer = { open, button, quote, RATES };
})();
