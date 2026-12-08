/* 티고다 골프장 위치 지도 애드온
 *
 * 카드·상세 화면의 위치 설명(지역, 가까운 도시, 📍 IC)을 누르면 사이트 안에서 작은 지도 창(모바일은 바텀시트)을 띄웁니다.
 * 지도는 구글 지도 임베드(iframe)입니다.
 *   - KEY 가 있으면 공식 Maps Embed API(무료, 호출 수 제한 없음)를 씁니다. 키는 Google Cloud 에서
 *     "Maps Embed API" 만 켜고, 웹사이트 제한(teegoda.com/*, *.teegoda.com/*)을 걸어 둡니다. 키는 iframe 주소에
 *     그대로 보이는 값이라 공개돼도 되는 키입니다(제한으로 보호).
 *   - KEY 가 비어 있으면 키 없는 구글 지도 임베드 주소로 띄웁니다(임시).
 * 검색어: 일본은 일본어 이름, 해외는 영어 이름, 대한민국은 한국어 이름 + 지역. 좌표(c.ll)가 있으면 지도 중심을 거기에 맞춥니다.
 * 떼기: embed-data.mjs 의 ADDON:map 줄과 이 폴더를 지우면 됩니다(위치 줄은 그냥 글자로 남음).
 * 스타일은 .tgm- 접두사, 전역은 window.TeegodaMap 하나뿐.
 */
(function () {
  'use strict';
  if (window.TeegodaMap) return;
  let KEY = '';
  const CTRY = { KR: 'South Korea', JP: 'Japan', TH: 'Thailand', VN: 'Vietnam', PH: 'Philippines', MY: 'Malaysia', ID: 'Indonesia', CN: 'China', TW: 'Taiwan', SG: 'Singapore', KH: 'Cambodia', LA: 'Laos', AU: 'Australia', NZ: 'New Zealand', GU: 'Guam', US: 'United States' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const lang = () => (document.documentElement.lang || 'ko').slice(0, 2);

  // 구글이 가장 잘 찾는 이름으로 검색어를 만듭니다.
  function query(c) {
    const area = String(c.area || '').split('>').map((s) => s.trim()).filter(Boolean);
    if (c.country === 'JP') return c.nameJa || c.nameEn || c.name;
    if (c.country === 'KR') {
      const reg = (area[area.length - 1] || '').replace(/\(.*?\)/g, '').trim();
      // 이름을 감춘 골프장(비공개·가명)은 그 동네만 보여 줍니다(다른 골프장을 찍지 않도록).
      if (/비공개|가명/.test(c.name)) return `${reg} 골프장`.trim();
      // '수원'·'코리아'·'타니'처럼 골프장이라는 말이 없는 이름은 도시나 다른 곳이 먼저 나와서 '골프장'을 붙입니다.
      const golf = /CC|GC|C\.C|G\.C|골프|컨트리|클럽|리조트|링크스|파빌리온|퍼블릭/i.test(c.name);
      return `${c.name}${golf ? '' : ' 골프장'} ${reg}`.trim();
    }
    return `${c.nameEn || c.name}, ${CTRY[c.country] || ''}`.replace(/, $/, '');
  }
  function src(c) {
    const q = query(c), ll = Array.isArray(c.ll) ? c.ll.join(',') : '';
    if (KEY) return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(KEY)}&q=${encodeURIComponent(q)}${ll ? `&center=${ll}&zoom=12` : ''}&language=${lang()}`;
    return `https://maps.google.com/maps?q=${encodeURIComponent(q)}${ll ? `&ll=${ll}` : ''}&z=12&hl=${lang()}&output=embed`;
  }
  // 구글 지도 앱/웹으로 여는 공식 링크(Maps URLs).
  const outUrl = (c) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query(c))}`;

  const CSS = `
dialog.tgm{padding:0;border:0;border-radius:18px;width:min(720px,calc(100vw - 32px));max-width:none;max-height:none;background:var(--card,#fff);color:var(--ink,#111);overflow:hidden;box-shadow:0 18px 50px -12px #0008}
dialog.tgm::backdrop{background:#0009}
.tgm-h{display:flex;align-items:center;gap:10px;padding:12px 14px 10px 18px}
.tgm-h b{flex:1;min-width:0;font-size:16px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tgm-h small{display:block;font-weight:400;font-size:12.5px;color:var(--sub,#667);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tgm-x{border:0;background:none;font-size:26px;line-height:1;cursor:pointer;color:var(--sub,#667);min-width:40px;min-height:40px}
.tgm-f{position:relative;height:min(60vh,460px);background:#e8ece9}
.tgm-f iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.tgm-b{display:flex;justify-content:flex-end;padding:8px 14px calc(10px + env(safe-area-inset-bottom))}
.tgm-b a{font-size:13px;color:var(--sub,#667);text-decoration:underline;padding:6px 4px}
@media(max-width:600px){dialog.tgm{margin:auto 0 0;width:100%;border-radius:18px 18px 0 0}.tgm-f{height:58vh}}
.loc{cursor:pointer}.loc::after{content:'지도';display:inline-block;margin-left:6px;padding:0 6px;border:1px solid var(--line,#ccd);border-radius:999px;font-size:11px;line-height:17px;color:var(--green,#0b7a45);vertical-align:1px;white-space:nowrap}
.loc:hover{text-decoration:underline;text-decoration-style:dotted}
:root[lang=en] .loc::after{content:'Map'}:root[lang=ja] .loc::after,:root[lang^=zh] .loc::after{content:'地图'}.loc2::after{display:none}`;

  let dlg = null;
  function ensure() {
    if (dlg) return dlg;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.className = 'tgm'; dlg.setAttribute('aria-labelledby', 'tgm-t');
    dlg.innerHTML = `<div class="tgm-h"><b id="tgm-t"></b><button type="button" class="tgm-x" aria-label="닫기">×</button></div><div class="tgm-f"></div><div class="tgm-b"><a target="_blank" rel="noopener">구글 지도에서 열기</a></div>`;
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.tgm-x')) dlg.close(); });
    dlg.addEventListener('close', () => { dlg.querySelector('.tgm-f').innerHTML = ''; });
    document.body.appendChild(dlg);
    return dlg;
  }
  function open(c) {
    if (!c) return;
    const d = ensure();
    d.querySelector('#tgm-t').innerHTML = `${esc(c.name)}<small>${esc([c.area, c.near].filter(Boolean).join(' · '))}</small>`;
    d.querySelector('.tgm-f').innerHTML = `<iframe title="${esc(c.name)} 위치 지도" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen src="${esc(src(c))}"></iframe>`;
    d.querySelector('.tgm-b a').href = outUrl(c);
    if (!d.open) d.showModal();
  }
  // 스타일(위치 줄의 '지도' 표시)은 처음부터 넣어 둡니다.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure); else ensure();
  window.TeegodaMap = { open, query, config(o) { if (o && o.key) KEY = o.key; } };
})();
