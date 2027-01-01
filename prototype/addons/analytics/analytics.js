// 티고다 방문 분석 애드온: 구글 애널리틱스 4(방문자 수·검색·클릭 이벤트) + 마이크로소프트 클래리티(클릭 히트맵·스크롤·화면 녹화).
// - 아래 두 ID 가 비어 있으면 아무것도 불러오지 않아요. ID 는 공개 값이라 저장소에 둬도 됩니다(비밀번호·키 아님).
// - teegoda.com 에서만 켜집니다(로컬 미리보기·자동 점검 방문은 세지 않아요).
// - 개인정보 처리방침(/privacy/)의 '분석 거부'를 누른 브라우저, 또는 브라우저의 GPC(추적 거부 신호)를 켠 방문자는 보내지 않아요.
// - 주소에 ?tgdebug=1 을 붙이면 보내는 이벤트를 콘솔에 찍어 확인할 수 있어요(window.tgTrack.log 에도 남음).
// 떼려면 prototype/addons/analytics 폴더를 지우면 됩니다.
(function () {
  var GA_ID = 'G-9CPRHN1YQB';       // 구글 애널리틱스 4 측정 ID (예: G-ABC123XYZ)
  var CLARITY_ID = 'zqrzvl6jjx';  // 마이크로소프트 클래리티 프로젝트 ID (예: abcd1234ef)
  var OPT = 'tg-analytics-off';
  var debug = /[?&]tgdebug=1/.test(location.search);
  var live = /(^|\.)teegoda\.com$/.test(location.hostname);
  var off = false;
  try { off = localStorage.getItem(OPT) === '1'; } catch (e) {}
  if (navigator.globalPrivacyControl === true) off = true;
  var on = (live || debug) && !off;
  var lang = 'ko';
  try { lang = window.TG_LANG || localStorage.getItem('tg-lang') || (navigator.language || 'ko').slice(0, 2); } catch (e) {}
  var log = [];

  if (on && GA_ID && live) {
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('set', 'user_properties', { site_lang: lang });
    window.gtag('config', GA_ID, { site_lang: lang });
  }
  if (on && CLARITY_ID && live) {
    (function (c, l, a, r, i) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      var t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      var y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
    window.clarity('set', 'site_lang', lang);
  }

  // 화면 코드가 부르는 이벤트 함수: tgTrack('search', { country: 'JP', ... })
  function tgTrack(name, params) {
    if (!on) return;
    var p = {};
    // 'value' 는 GA4 에서 금액(전환 가치)용 예약 이름이라 'choice' 로 바꿔 보냅니다.
    for (var k in params || {}) { var v = params[k]; if (v === '' || v == null) continue; p[k === 'value' ? 'choice' : k] = typeof v === 'string' ? v.slice(0, 100) : v; }
    log.push([name, p]); if (log.length > 200) log.shift();
    if (debug) try { console.log('[tgTrack]', name, p); } catch (e) {}
    if (window.gtag && GA_ID && live) window.gtag('event', name, p);
    if (window.clarity && CLARITY_ID && live) {
      window.clarity('event', name);
      if (p.country) window.clarity('set', 'country', p.country);
      // 예약처로 넘어간 방문은 클래리티가 녹화를 꼭 남기도록 표시
      if (name === 'booking_click') window.clarity('upgrade', 'booking_click');
    }
  }
  tgTrack.log = log;
  tgTrack.enabled = on;
  tgTrack.optOut = function (yes) { try { if (yes) localStorage.setItem(OPT, '1'); else localStorage.removeItem(OPT); } catch (e) {} };
  tgTrack.isOptedOut = function () { try { return localStorage.getItem(OPT) === '1'; } catch (e) { return false; } };
  window.tgTrack = tgTrack;

  // 애드온(골프장 왕복 차량)·나중에 붙는 버튼: data-ev="이벤트이름" 을 달면 누를 때 자동으로 셉니다.
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var b = t.closest('.tgx-btn[data-tgx]');
    if (b) { var o = {}; try { o = JSON.parse(b.dataset.tgx); } catch (err) {} tgTrack('transfer_open', { course: o.course || '', course_country: o.country || '', course_area: o.area || '' }); return; }
    var a = t.closest('.tgx-scrim a[href^="http"]');
    if (a) { var h = ''; try { h = new URL(a.href).hostname; } catch (err) {} var nm = a.querySelector('b'); tgTrack('transfer_partner_click', { partner: (nm ? nm.textContent : a.textContent).trim().slice(0, 60), host: h }); return; }
    var d = t.closest('[data-ev]');
    if (d) tgTrack(d.dataset.ev, { label: (d.dataset.evLabel || d.textContent || '').trim().slice(0, 60) });
  }, true);
})();
