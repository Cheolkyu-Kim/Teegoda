// 검색엔진용 정적 페이지: 골프장마다 한 페이지(/golf/<나라>/<이름-지역>/)와 전체 목록(/golf/), sitemap.xml, robots.txt.
// 자바스크립트를 돌리지 않아도 골프장 이름·날짜별 최저가·예약처가 HTML에 그대로 보이게 만듭니다.
// 가격은 그날 수집한 실제 값만 씁니다. embed-data.mjs --split 이 부릅니다.
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { privacyBody } from './privacy-page.mjs';
import { writeKeyFile } from './indexnow.mjs';
import { LOCALES, loadLocales, localHub } from './seo-locales.mjs';
// 방문 분석 애드온(GA4·클래리티): 홈과 같은 스크립트를 골프장 페이지에도 넣어 검색 유입을 셉니다.
const ANALYTICS = await readFile(new URL('../prototype/addons/analytics/analytics.js', import.meta.url), 'utf8').catch(() => '');

const COUNTRY = { KR: ['kr', '대한민국'], JP: ['jp', '일본'], TH: ['th', '태국'], VN: ['vn', '베트남'], CN: ['cn', '중국'], TW: ['tw', '대만'], PH: ['ph', '필리핀'], MY: ['my', '말레이시아'], ID: ['id', '인도네시아'], SG: ['sg', '싱가포르'], KH: ['kh', '캄보디아'], LA: ['la', '라오스'], GU: ['gu', '괌'], AU: ['au', '호주'], NZ: ['nz', '뉴질랜드'], AE: ['ae', '아랍에미리트'], OM: ['om', '오만'], MU: ['mu', '모리셔스'], LK: ['lk', '스리랑카'], US: ['us', '미국'] };
// 이름을 숨긴 골프장(비공개·가명 등)은 검색 페이지를 만들지 않아요. 검색어가 될 실제 이름이 없어서예요.
const HIDDEN = /비공개|가명|회원제_|회원제\d|명문회원제|서울인근/;
const esc = (s = '') => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const lastArea = (a = '') => a.split(' > ').pop().replace(/\s*\(.*\)\s*/g, '').trim();
const slugify = (s) => s.normalize('NFC').replace(/[\s/\\?#%&+·.,:;'"()[\]{}<>|]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const dlabel = (d) => { const t = new Date(`${d}T00:00:00Z`); return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일(${WD[t.getUTCDay()]})`; };
const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const OLD_FX = { JPY: 'jpyKrw', THB: 'thbKrw', VND: 'vndKrw', USD: 'usdKrw', CNY: 'cnyKrw' };
// 원화로 바꾼 값. 환율을 모르는 통화는 null.
export const toKrw = (n, cur, fx = {}) => { if (!cur || cur === 'KRW') return n; const r = fx.krw?.[cur] ?? fx[OLD_FX[cur]]; return r > 0 ? n * r : null; };
const money = (n, cur, fx) => {
  if (cur === 'KRW') return won(n);
  const sym = { JPY: '¥', THB: '฿', VND: '₫' }[cur] ?? `${cur} `;
  const k = toKrw(n, cur, fx);
  return `${sym}${Math.round(n).toLocaleString('ko-KR')}${k ? ` <small>(약 ${won(Math.round(k / 100) * 100)})</small>` : ''}`;
};
const kstStamp = (iso) => {
  if (!iso) return '';
  const t = new Date(new Date(iso).getTime() + 9 * 3600e3);
  return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
};
const offerUrl = (c, o) => (c.urlTpl && o.pid ? c.urlTpl.split('{p}').join(o.pid) : o.url || (c.urls || {})[o.site] || '');
// 비교 금액(사이트 홈과 같은 기준): 해외(대한민국·일본 밖)는 캐디·카트·결제 수수료를 더한 1인 총액(tot, 걸어서 칠 수 있는 곳은 카트 탄 값 +ko),
// 일본은 4인 1팀 기준 1인 총액(소비세·이용세 포함), 대한민국은 1인 그린피(캐디피·카트비 현장 별도). 나라를 아는 곳에서 basisOf 로 정해 둡니다.
const VAL = new WeakMap();
const isOV = (k) => !!k && k !== 'KR' && k !== 'JP';
export const basisValue = (o, country) => (isOV(country) && o.tot != null ? o.tot + (o.ko || 0) : o.price);
const price = (o) => VAL.get(o) ?? o.tot ?? o.price;
// 최저가 비교에 넣는 플랜: 같은 기준으로 일반 사용자가 바로 예약할 수 있는 정규 라운드만.
// 빼는 것: 조인·양도, 수수료 미확인(fu), 캐디·카트 포함 여부를 모름(nb), 숙박객 전용(guest), 9홀·하프(h9),
// 일본은 단체 컴페(compe)·연령 한정(ag)·4인 1팀으로 못 하는 플랜. 외국인 요금·회원 전용가는 수집 단계에서 이미 걸러요.
export function eligible(o, country) {
  if (/(조인|양도)$/.test(o.site) || /조인|양도/.test(o.note || '')) return false;
  if (o.fu || o.nb || o.guest || o.h9 || o.dk || o.hu) return false;
  if (country === 'JP' && (o.compe || o.ag || (o.cur === 'JPY' && !((o.pmin || 1) <= 4 && 4 <= (o.pmax || 4))))) return false;
  return true;
}
// 최저가 비교에서 빠지는 가격만 남은 날에 그 가격 옆에 붙이는 이유(화면 표시와 같은 말).
export function refNote(o) {
  if (o.hu) return '9홀 코스 · 18홀 가격인지 미확인';
  if (o.h9) return '9홀 하프';
  if (o.dk) return '늦은 티타임 · 해 지기 전 18홀 확인 필요';
  if (o.lq) return '예약 때 금액 확인(다른 예약처보다 많이 낮음)';
  if (o.fu) return '결제 수수료 별도(금액 미확인)';
  if (o.nb) return '캐디·카트 포함 여부 확인 필요';
  if (o.guest) return '숙박객 전용';
  return '';
}
// 해외 예약처 중 가격에 세금이 들어 있다고 확인한 곳.
export const TAX_OK = new Set(['TH|골프딕']); // 골프딕 베트남은 아직 확인 전이에요.
// 세금 문구는 없지만, 결제 화면 총액이 저희 가격과 같고 세금 줄이 따로 없다고 확인한 곳.
// 골프T 태국: 사용자 결제 화면 캡처(2026-12-25, 니칸티 1/15 06:00 · 2명 453,860원 = 1인 ฿5,500).
// 골프세이버스 태국: 결제 요약이 상품가·결제 수수료 4%·총액뿐(2026-12-22·25, 수수료는 가격에 포함).
export const NOEXTRA_OK = new Set(['TH|골프T', 'TH|골프세이버스']);
// 금액 옆에 붙이는 '무엇이 들어 있나' 한 줄.
export function incLabel(o, country) {
  if (country === 'KR') return '그린피 · 캐디피·카트비 현장 별도';
  if (country === 'JP') return `${o.caddie === 'caddie' || o.ci ? '캐디 포함' : '셀프 플레이(노캐디)'} · 세금 포함`;
  if (o.tot == null) return '그린피 · 캐디·카트 확인필요';
  const hasC = o.ci || o.xc, hasK = o.ki || o.xk || o.ko;
  // 세금 포함은 확인된 예약처에만 적어요(2026-12-25). 골프딕: 결제 화면 '부가세 7% 포함', 총액 = 표시 가격(사용자 캡처).
  // 골프T·골프세이버스·골프부킹·바이골프·라쿠텐 GORA 해외는 공개 페이지에 세금 문구가 없어 미확인이라 적지 않아요.
  const key = `${country}|${o.site}`;
  const tax = TAX_OK.has(key) ? ' · 세금 포함' : NOEXTRA_OK.has(key) ? ' · 결제 때 추가 금액 없음' : '';
  if (hasC && hasK) return '캐디·카트 포함' + tax;
  if (!hasC && !o.co && !o.cx) return (hasK ? '노캐디 · 카트 포함' : '노캐디 셀프라운드') + tax;
  return (hasK ? (o.cx ? '카트 포함 · 캐디피 별도' : '카트 포함 · 캐디 선택') : hasC ? '캐디 포함 · 카트 없음' : '캐디·카트 별도') + tax;
}
export const basisLine = (country) => (country === 'KR'
  ? '대한민국은 1인 그린피 기준이에요. 캐디피(팀당)·카트비는 보통 현장에서 따로 내요.'
  : country === 'JP'
    ? '일본은 4인 1팀 기준 1인 총액이에요. 소비세·골프장 이용세가 들어 있어요.'
    : '캐디·카트·결제 수수료를 더한 1인 총액이에요(캐디 팁 별도).');
// 한 골프장에 달러·바트·위안 가격이 섞여 있어서, 비교는 꼭 원화로 바꾼 값으로 합니다. 환율을 모르는 통화는 맨 뒤로 보내요.
export const krwPrice = (o, fx) => toKrw(price(o), o.cur, fx) ?? 1e15;
export const cheapest = (offers, fx) => offers.reduce((a, o) => (a && krwPrice(a, fx) <= krwPrice(o, fx) ? a : o), null);

// 지역 모음 페이지(/golf/<나라>/<지역>-골프장/): 사람들이 실제로 치는 검색어("파타야 골프장", "용인 골프장")에 맞춘 페이지예요.
// 지역 이름: 대한민국은 시·군(경기남부 > 용인 → 용인), 일본은 현(효고현 (고베·오사카 근교) → 효고현), 그 밖은 '나라 > 지역'의 지역.
export const HUB_MIN = 3;
// 파3·쇼트·9홀 코스는 정규 18홀과 값이 달라서 '가장 싼 곳' 순위에 넣지 않고 아래 따로 보여요.
export const isShort = (c) => !!c.p3 || /9홀|파3|파 3|쇼트|숏코스|파54|par\s?3/i.test(`${c.name} ${c.nameEn || ''}`);
export function hubArea(c) {
  const parts = (c.area || '').split(' > ').map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return null;
  let name; let hint = ''; let raw;
  // raw: 사이트 검색 화면의 지역 값(대한민국은 시·군, 해외는 마지막 지역, 일본은 현 이름 그대로). 지역 페이지가 이 값으로 결과 화면을 엽니다.
  if (c.country === 'KR') { if (!c.city) return null; name = c.city; hint = parts[0]; raw = c.city; } // 시·군을 모르는 곳은 빼요
  else if (parts.length === 1) { const m = parts[0].match(/^(.*?)\s*\((.*)\)\s*$/); name = m ? m[1] : parts[0]; hint = m ? m[2] : ''; raw = parts[0]; }
  else { name = parts[1]; raw = parts[parts.length - 1]; }
  name = name.replace(/\s+[A-Za-z][A-Za-z\s-]*$/, '').trim(); // '광둥(광동) Guangdong' → '광둥(광동)'
  if (!name || /기타/.test(name)) return null;
  return { name, hint, raw };
}
export const hubPool = (offers, country) => offers.filter((o) => eligible(o, country));
// 가까운 7일 안에서 1인 최저가(원화 환산 기준)와 그 날짜.
export function hubBest(days, until) {
  let best = null;
  for (const d of days.filter((x) => x.date <= until)) {
    const o = cheapest(hubPool(d.c.offers, d.c.country), d.fx);
    if (!o) continue;
    const k = toKrw(price(o), o.cur, d.fx);
    if (k == null) continue;
    if (!best || k < best.krw) best = { o, krw: k, date: d.date, fx: d.fx, builtAt: d.builtAt };
  }
  return best;
}

const CSS = `*{box-sizing:border-box}html,body{margin:0}body{font:16px/1.6 "Noto Sans KR",system-ui,sans-serif;color:#0f1a14;background:#f4f6f2}
a{color:#0b5631}header{background:#0b5631}header .w{display:flex;align-items:center;height:56px}
.logo{color:#fff;text-decoration:none;font-weight:900;font-size:22px;letter-spacing:-.04em;display:flex;gap:8px;align-items:center}.logo svg{width:24px;height:24px}
.w{max-width:960px;margin:0 auto;padding:0 20px}main{padding:22px 0 48px}
.bc{font-size:14px;color:#5a6b60;margin:0 0 8px}.bc a{color:#5a6b60;text-decoration:none}.bc a:hover{text-decoration:underline}
h1{font-size:clamp(24px,4vw,34px);line-height:1.2;letter-spacing:-.03em;margin:0 0 4px}.alt{color:#5a6b60;margin:0 0 16px;font-size:15px}
.lead{background:#fff;border:1px solid #e1e7e2;border-radius:14px;padding:16px 18px;margin:0 0 22px}.lead b{font-size:20px}
h2{font-size:20px;letter-spacing:-.02em;margin:28px 0 10px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e1e7e2;border-radius:12px;overflow:hidden;font-size:15px}
th:first-child,td:first-child{white-space:nowrap}@media(max-width:600px){td.n small{display:block}th,td{padding:9px 8px}}th,td{padding:10px 12px;border-bottom:1px solid #eef2ef;text-align:left;vertical-align:top}th{background:#f1f5f2;font-weight:700;font-size:14px;color:#3d4d43}
.n{text-align:right}td.n{font-variant-numeric:tabular-nums;white-space:nowrap}tr.best td{background:#fffbe6}small{color:#5a6b60}
.rv{display:inline-block;margin:-10px 0 6px;font-weight:700;text-decoration:none;background:#fff;border:1px solid #e1e7e2;border-radius:999px;padding:6px 14px;font-size:14px}
.cta{display:inline-block;margin:24px 0 0;background:#0f6b3e;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:10px}
.note{font-size:13px;color:#5a6b60;margin:14px 0 0}ul.list{columns:2 220px;padding-left:18px}ul.list li{break-inside:avoid;margin:2px 0}
footer{border-top:1px solid #e1e7e2;padding:18px 0 28px;font-size:13px;color:#5a6b60}`;
const LOGO = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#fff"/><path d="M11 19V6l7 3-7 3" fill="#ffd23f" stroke="#0b5631" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="13" cy="20" rx="6" ry="1.6" fill="#0f6b3e"/></svg>';

// 지역 페이지: 사이트 홈 화면(검색 결과 화면)을 그 지역으로 맞춰 연 것과 같아요. 검색엔진도 자바스크립트 없이 읽을 수 있게
// 제목·설명·골프장별 최저가 표는 HTML 에 그대로 넣고, 방문자는 같은 표를 결과 화면 아래에서 봅니다(검색엔진과 방문자가 같은 내용).
export function regionPage(home, { site, path, title, desc, ld, preset, heading, summary, lang = 'ko', alts = [] }) {
  const url = `${site}${path}`;
  const hash = `#results?${new URLSearchParams(preset)}`;
  let h = home;
  const sub = (re, val) => { h = h.replace(re, () => val); };
  sub(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  sub(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  sub(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(url)}">`);
  sub(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(url)}">`);
  sub(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
  sub(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  sub(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  // 언어별 주소(hreflang): 일본어·중국어 주소는 브라우저 언어와 상관없이 그 언어로 열고, 서로를 가리키는 표시를 모든 언어 페이지에 똑같이 넣어요.
  if (lang !== 'ko') {
    sub(/<html lang="ko">/, `<html lang="${LOCALES[lang].html}">`);
    sub(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${LOCALES[lang].og}">`);
    sub(/<meta property="og:site_name" content="[^"]*">/, '<meta property="og:site_name" content="Teegoda">');
  }
  if (alts.length) sub(/<\/head>/, `${altTags(site, alts)}</head>`);
  // 홈과 같은 파일(days/, crew/ 등)을 쓰도록 기준 주소를 / 로 두고, 주소의 #결과 부분은 이 페이지 주소에 붙게 합니다.
  const pre = `<base href="/"><script>${lang !== 'ko' ? `window.TG_LANG='${lang}';` : ''}(function(){var f=function(u){return typeof u==='string'&&u.charAt(0)==='#'?location.pathname+location.search+u:u},r=history.replaceState.bind(history),p=history.pushState.bind(history);history.replaceState=function(s,t,u){return r(s,t,f(u))};history.pushState=function(s,t,u){return p(s,t,f(u))};if(location.hash.indexOf('#results')!==0)history.replaceState(null,'',${JSON.stringify(hash)})})()</script>`;
  sub(/<head>/, `<head>${pre}`);
  sub(/<h1>[\s\S]*?<\/h1>/, `<h1>${heading}</h1>`);
  sub(/<\/div><\/main>/, `<section class="seohub" style="margin:28px 0 8px">${summary}</section></div></main>`);
  return h;
}

// alts: [[언어, 주소]…]. 한국어 주소는 브라우저 언어를 따라 바뀌는 화면이라 x-default 로도 적어요.
export const altTags = (site, alts) => alts.flatMap(([l, p]) => [l === 'ko' ? 'ko' : LOCALES[l].html, ...(l === 'ko' ? ['x-default'] : [])].map((x) => `<link rel="alternate" hreflang="${x}" href="${esc(encodeURI(`${site}${p}`))}">`)).join('');

export function page({ site, path, title, desc, body, ld }) {
  const url = `${site}${path}`;
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="티고다"><meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${esc(url)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${site}og.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0f6b3e">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
${ANALYTICS ? `<script>${ANALYTICS.replace(/<\/script/gi, '<\\/script')}</script>` : ''}
<style>${CSS}</style></head><body>
<header><div class="w"><a class="logo" href="${site}">${LOGO}티고다</a></div></header>
<main class="w">${body}</main>
<footer><div class="w"><a href="${site}about/">티고다 소개</a> · <a href="${site}golf/">골프장 목록</a> · <a href="${site}privacy/">개인정보 처리방침</a><br>티고다 · 당신이 찾는 골프장을 더 좋은 가격에. 가격은 각 예약 사이트에 공개된 값을 조사 시각에 모은 것이며, 예약 시점에 바뀔 수 있어요.</div></footer>
</body></html>`;
}

// 영상이 있는 골프장 목록(실시간 서버, 영상 자체가 아니라 '나라|이름'만). 못 받으면 버튼을 하나도 붙이지 않아요(눌렀는데 영상이 없는 일 방지).
let YT_HAS = new Set();
async function loadYtHas() {
  try { const r = await fetch(process.env.REVIEWS_HAS_URL || 'https://live.teegoda.com/reviews/has', { signal: AbortSignal.timeout(15e3) }); if (r.ok) YT_HAS = new Set(await r.json()); } catch {}
  console.log(`영상 있는 골프장 ${YT_HAS.size}곳(소개 페이지 영상 버튼)`);
}
export async function buildSeoPages(days, outDir, site) {
  await loadYtHas();
  const HOME = await readFile(`${outDir}/index.html`, 'utf8').catch(() => null);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = days.filter((d) => d.date >= today);
  const use = upcoming.length ? upcoming : days;
  // 같은 골프장(나라+이름+지역)을 날짜를 가로질러 모읍니다. 출처가 늘면 id가 바뀌어서 id 대신 이름·지역으로 묶어요.
  for (const d of use) for (const c of d.courses) for (const o of c.offers || []) VAL.set(o, basisValue(o, c.country));
  const byKey = new Map();
  for (const d of use) {
    for (const c of d.courses) {
      if (!COUNTRY[c.country] || !c.offers?.length || HIDDEN.test(c.name)) continue;
      const key = `${c.country}|${c.name}|${c.area}`;
      if (!byKey.has(key)) byKey.set(key, { c, days: [] });
      const e = byKey.get(key);
      if (!e.c.nameEn && c.nameEn) e.c = { ...e.c, nameEn: c.nameEn };
      e.days.push({ date: d.date, builtAt: d.builtAt, far: d.far, fx: d.fx || {}, c });
    }
  }
  // 날짜별 최저가 표는 매일 새로 받는 가까운 날짜만 싣습니다(먼 날짜까지 넣으면 페이지가 서너 배로 커져요).
  // 가까운 날짜가 하나도 없는 골프장은 먼 날짜로 페이지를 만듭니다.
  for (const e of byKey.values()) { const nearDays = e.days.filter((d) => !d.far); if (nearDays.length) e.days = nearDays; }
  const used = new Set();
  const entries = [];
  for (const e of byKey.values()) {
    const { c } = e;
    const [cc, cname] = COUNTRY[c.country];
    let slug = slugify(`${c.name}-${lastArea(c.area)}`) || slugify(c.id);
    while (used.has(`${cc}/${slug}`)) slug += '-2';
    used.add(`${cc}/${slug}`);
    entries.push({ ...e, cc, cname, path: `golf/${cc}/${slug}/` });
  }

  // 지역 모음 페이지 묶기: 같은 나라·같은 지역 골프장이 HUB_MIN곳 이상일 때만 만들어요.
  const hubMap = new Map();
  for (const e of entries) {
    const h = hubArea(e.c);
    if (!h) continue;
    const key = `${e.cc}|${h.hint}|${h.name}`;
    if (!hubMap.has(key)) hubMap.set(key, { ...h, cc: e.cc, country: e.c.country, cname: e.cname, list: [] });
    hubMap.get(key).list.push(e);
  }
  // 대한민국은 권역을 제목에 넣지 않되, 같은 시·군 이름이 두 권역에 있으면(고성, 광주) 권역을 붙여 구분해요.
  const krCount = {};
  for (const h of hubMap.values()) if (h.country === 'KR') krCount[h.name] = (krCount[h.name] || 0) + 1;
  for (const h of hubMap.values()) if (h.country === 'KR') { const dup = krCount[h.name] > 1; h.preset = `${dup ? h.hint : ''}>${h.raw}`; if (dup) h.name = `${h.name}(${h.hint})`; h.hint = ''; }
  for (const h of hubMap.values()) if (h.country !== 'KR') h.preset = h.raw;
  const hubs = [];
  for (const h of hubMap.values()) {
    if (h.list.length < HUB_MIN) continue;
    let slug = slugify(`${h.name}-골프장`);
    while (used.has(`${h.cc}/${slug}`)) slug += '-2';
    used.add(`${h.cc}/${slug}`);
    h.path = `golf/${h.cc}/${slug}/`;
    for (const e of h.list) e.hub = h;
    hubs.push(h);
  }

  for (const e of entries) {
    const { c, cname } = e;
    const rows = e.days.map((d) => {
      const pool = [(o) => eligible(o, c.country), (o) => !o.guest && !o.fu, () => true].map((f) => d.c.offers.filter(f)).find((a) => a.length); // 숙박객 전용·9홀(하프) 플랜은 최저가에서 빼요
      const best = cheapest(pool, d.fx);
      const ref = !eligible(best, c.country) ? refNote(best) : ''; // 비교 기준에 맞는 가격이 없어 참고 가격을 보여 주는 날
      const sites = new Set(d.c.offers.map((o) => o.site));
      return { ...d, best, ref, sites };
    });
    const first = rows[0];
    // 가장 가까운 날짜의 예약처별 최저가
    const per = new Map();
    const perOK = first.c.offers.some((o) => eligible(o, c.country)); // 없으면 참고 가격을 이유와 함께 보여 줘요
    for (const o of first.c.offers) { if (perOK ? !eligible(o, c.country) : o.guest) continue; const p = per.get(o.site); if (!p || krwPrice(o, first.fx) < krwPrice(p, first.fx)) per.set(o.site, o); }
    const perRows = [...per.values()].sort((a, b) => krwPrice(a, first.fx) - krwPrice(b, first.fx));
    const alt = [c.nameEn, c.nameJa].filter(Boolean).join(' · ');
    const areaTxt = (c.area + (c.sub ? ' > ' + c.sub : '')).replace(/ > /g, ' ');
    const bestTxt = `${dlabel(first.date)} ${first.ref ? '참고 가격' : '최저'} ${money(price(first.best), first.best.cur, first.fx).replace(/<[^>]+>/g, '')}${first.ref ? `(${first.ref})` : ''}`;
    const title = `${c.name} 그린피 최저가 비교 (${lastArea(c.area)}) | 티고다`;
    const desc = `${c.name}${alt ? `(${alt})` : ''} ${areaTxt} 골프장 그린피를 예약 사이트 ${per.size}곳에서 모아 비교했어요. ${bestTxt}. 날짜별 최저가와 예약처를 한눈에 확인하세요.`;
    const crumbs = [['티고다', site], ['골프장 목록', `${site}golf/`], [cname, `${site}golf/#${e.cc}`], ...(e.hub ? [[`${e.hub.name} 골프장`, `${site}${e.hub.path}`]] : [])];
    const body = `<p class="bc">${crumbs.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' › ')} › ${esc(c.area.replace(/ > /g, ' › '))}</p>
<h1>${esc(c.name)} 그린피 최저가 비교</h1>
<p class="alt">${esc(areaTxt)}${alt ? ` · ${esc(alt)}` : ''}${c.near ? ` · ${esc(c.near)}` : ''}</p>
<div class="lead"><b>${dlabel(first.date)} ${first.ref ? '참고 가격' : '최저'} ${money(price(first.best), first.best.cur, first.fx)}</b>${first.ref ? `<br><small>${esc(first.ref)} · 최저가 비교 제외</small>` : ''}<br>
${esc(basisLine(c.country))} 예약처 ${per.size}곳(${esc([...per.keys()].join(', '))})의 공개 가격을 모았어요.</div>
${YT_HAS.has(`${c.country}|${c.name}`) ? `<p><a class="rv" data-ev="seo_review_click" href="${site}#results?${esc(new URLSearchParams({ c: c.country, d: first.date, o: first.c.id, t: 'rev' }).toString())}">▶ 영상 후기 보기</a></p>` : ''}
<h2>${dlabel(first.date)} 예약처별 최저가</h2>
<table><thead><tr><th>예약처</th><th>내용</th><th class="n">가격(1인)</th></tr></thead><tbody>
${perRows.map((o, i) => {
    const u = offerUrl(first.c, o);
    const what = [o.time, o.layout, o.plan, incLabel(o, c.country), perOK ? '' : refNote(o)].filter(Boolean).join(' · ');
    return `<tr${i === 0 ? ' class="best"' : ''}><td>${u ? `<a href="${esc(u)}" rel="nofollow sponsored noopener" target="_blank">${esc(o.site)}</a>` : esc(o.site)}</td><td>${esc(what)}</td><td class="n">${money(price(o), o.cur, first.fx)}</td></tr>`;
  }).join('\n')}
</tbody></table>
${rows.length > 1 ? `<h2>날짜별 최저가</h2>
<table><thead><tr><th>날짜</th><th>최저가 예약처</th><th class="n">예약처 수</th><th class="n">최저가(1인)</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${dlabel(r.date)}</td><td>${esc(r.best.site)}${r.ref ? `<br><small>${esc(r.ref)}</small>` : ''}</td><td class="n">${r.sites.size}곳</td><td class="n">${money(price(r.best), r.best.cur, r.fx)}</td></tr>`).join('\n')}
</tbody></table>` : ''}
<a class="cta" data-ev="seo_cta_click" href="${site}">티고다에서 다른 날짜·주변 골프장과 비교하기</a>
${e.hub ? `<p><a href="${site}${e.hub.path}">${esc(e.hub.name)} 골프장 ${e.hub.list.length}곳 최저가 한눈에 보기</a></p>` : ''}
<p class="note">가격은 각 예약 사이트에 게시된 값을 모은 것이에요. 실제 예약 가격과 잔여 티타임은 예약처에서 확인해 주세요.${first.best.cur !== 'KRW' ? ' 원화는 조사일 환율로 계산한 참고 값이에요.' : ''}</p>`;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'GolfCourse', name: c.name, ...(alt ? { alternateName: alt.split(' · ') } : {}), address: { '@type': 'PostalAddress', addressRegion: areaTxt, addressCountry: c.country }, url: `${site}${e.path}` },
        { '@type': 'BreadcrumbList', itemListElement: [...crumbs, [c.name, `${site}${e.path}`]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
      ],
    };
    await mkdir(`${outDir}/${e.path}`, { recursive: true });
    await writeFile(`${outDir}/${e.path}index.html`, page({ site, path: e.path, title, desc, body, ld }));
  }

  // 지역 모음 페이지 쓰기
  // 기준 기간: 오늘부터 7일(달력 기준). 이 안에 가격이 없으면 '가까운 7일 가격 없음'.
  const hubFrom = use[0]?.date ?? today;
  const hubTo = new Date(Date.parse(`${hubFrom}T00:00:00Z`) + 6 * 864e5).toISOString().slice(0, 10);
  const hubTable = (list, mark) => `<table><thead><tr><th>골프장 · 날짜 · 예약처 · 포함 내역</th><th class="n">최저가(1인)</th></tr></thead><tbody>
${list.map((r, i) => `<tr${mark && i === 0 && r.b ? ' class="best"' : ''}><td><a href="${site}${r.e.path}">${esc(r.e.c.name)}</a><br><small>${[r.e.c.sub ? esc(r.e.c.sub.replace(/ > /g, ' · ')) : '', r.b ? `${dlabel(r.b.date)} · ${esc(r.b.o.site)} · ${esc(incLabel(r.b.o, r.e.c.country))}` : '가까운 7일 가격 없음'].filter(Boolean).join(' · ')}</small></td><td class="n">${r.b ? money(price(r.b.o), r.b.o.cur, r.b.fx).replace(' <small>', '<br><small>') : ''}</td></tr>`).join('\n')}
</tbody></table>`;
  const TR = HOME ? await loadLocales(HOME) : {};
  const localPaths = [];
  for (const h of hubs) {
    const all = h.list.map((e) => ({ e, b: hubBest(e.days, hubTo) })).sort((x, y) => (x.b?.krw ?? 1e15) - (y.b?.krw ?? 1e15) || x.e.c.name.localeCompare(y.e.c.name, 'ko'));
    const rows = all.filter((r) => !isShort(r.e.c));
    const shorts = all.filter((r) => isShort(r.e.c));
    const priced = rows.filter((r) => r.b);
    const top = priced[0];
    const place = h.hint ? `${h.name}(${h.hint})` : h.name;
    const what = h.country === 'KR' ? '그린피' : '1인 총액';
    const title = h.country === 'KR' ? `${place} 골프 그린피 비교 · 골프장 ${h.list.length}곳 최저가 (${h.cname}) | 티고다` : `${place} 골프 가격 비교 · 골프장 ${h.list.length}곳 1인 총액 최저가 (${h.cname}) | 티고다`;
    // 검색 설명에는 금액을 넣지 않아요(검색 결과에 며칠씩 남아 실제 가격과 달라질 수 있어요). 포함 내역은 페이지 표에 줄마다 적혀 있어요.
    const incl = h.country === 'KR' ? '1인 그린피를' : h.country === 'JP' ? '4인 1팀 기준 1인 총액(세금 포함)을' : '1인 총액(캐디·카트·결제 수수료 포함, 캐디 팁 별도)을';
    const desc = `${h.cname} ${place} 골프 ${h.country === 'KR' ? '그린피를' : '가격을'} 한눈에 비교해요. ${place} 골프장 ${h.list.length}곳의 ${incl} 여러 예약 사이트에서 모았어요${h.country === 'KR' ? '(캐디피·카트비는 현장 별도)' : ''}. 날짜별 최저가와 예약처를 확인하세요.`;
    if (/NaN|undefined/.test(title + desc)) throw new Error(`지역 페이지 제목·설명에 빈 값: ${h.path} | ${desc}`);
    const crumbs = [['티고다', site], ['골프장 목록', `${site}golf/`], [h.cname, `${site}golf/#${h.cc}`], [`${h.name} 골프장`, `${site}${h.path}`]];
    const noteTxt = `<p class="note">가격은 각 예약 사이트에 게시된 값을 모은 것이에요. ${esc(basisLine(h.country))} 조인·양도, 9홀·하프, 숙박객 전용, 수수료나 캐디·카트 포함 여부를 알 수 없는 플랜은 비교에서 뺐어요.${h.country === 'JP' ? ' 단체 컴페·연령 한정 플랜도 뺐어요.' : ''}${h.country !== 'KR' ? ' 원화는 조사일 환율로 계산한 참고 값이에요.' : ''} 실제 예약 가격과 잔여 티타임은 예약처에서 확인해 주세요.</p>`;
    const body = `<p class="bc">${crumbs.slice(0, 3).map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' › ')} › ${esc(h.name)}</p>
<h1>${esc(place)} 골프장 ${what} 최저가 비교</h1>
<p class="alt">${esc(h.cname)} · 골프장 ${h.list.length}곳 · ${dlabel(hubFrom)} ~ ${dlabel(hubTo)} 중 최저가</p>
${top ? `<div class="lead"><b>가장 싼 곳: ${esc(top.e.c.name)} ${money(price(top.b.o), top.b.o.cur, top.b.fx)}</b><br>${dlabel(top.b.date)} · ${esc(top.b.o.site)} · ${esc(incLabel(top.b.o, h.country))}<br><small>${esc(basisLine(h.country))}</small></div>` : ''}
${hubTable(rows, true)}${shorts.length ? `<h2>파3·쇼트·9홀 코스</h2>${hubTable(shorts, false)}` : ''}
<a class="cta" data-ev="seo_cta_click" href="${site}">티고다에서 날짜를 골라 ${esc(h.name)} 골프장 비교하기</a>
${noteTxt}`;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'ItemList', name: `${place} 골프장`, numberOfItems: h.list.length, itemListElement: [...rows, ...shorts].map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}${r.e.path}`, name: r.e.c.name })) },
        { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
      ],
    };
    await mkdir(`${outDir}/${h.path}`, { recursive: true });
    const heading = `<span class="l2">${esc(place)} 골프장</span> <span class="l2">${what} 최저가 비교</span>`;
    const summary = `<style>.seohub table{width:100%;border-collapse:collapse;font-size:14px}.seohub th,.seohub td{padding:9px 10px;border-bottom:1px solid #e6ebe7;text-align:left;vertical-align:top}.seohub .n{text-align:right;white-space:nowrap}.seohub small{color:#5a6b60}.seohub th,.seohub td{white-space:normal}.seohub td.n,.seohub th.n{white-space:nowrap}.seohub h2{font-size:18px;margin:18px 0 8px}.seohub .note{font-size:12.5px;color:#5a6b60}.seohub .bc{font-size:13px;color:#5a6b60}.seohub .bc a{color:#5a6b60}</style>
<p class="bc">${crumbs.slice(0, 3).map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' › ')} › ${esc(h.name)}</p>
<h2>${esc(place)} 골프장 ${h.list.length}곳 · ${dlabel(hubFrom)} ~ ${dlabel(hubTo)} 최저가</h2>
${hubTable(rows, true)}${shorts.length ? `<h2>파3·쇼트·9홀 코스</h2>${hubTable(shorts, false)}` : ''}
${noteTxt}`;
    // 동남아 지역은 일본어·중국어 페이지도 만들어요(/ja/golf/…, /zh/golf/…). 옮기지 못한 한국어가 남는 지역은 건너뛰고 기록만 남겨요.
    const locals = Object.keys(TR).map((lang) => localHub({ lang, tr: TR[lang], h, rows, shorts, hubFrom, hubTo, price, toKrw, incLabel })).filter(Boolean);
    const alts = locals.length ? [['ko', h.path], ...locals.map((l) => [l.lang, l.path])] : [];
    for (const l of locals) {
      await mkdir(`${outDir}/${l.path}`, { recursive: true });
      const ldl = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Teegoda', site], [l.h1, `${site}${l.path}`]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) };
      await writeFile(`${outDir}/${l.path}index.html`, regionPage(HOME, { site, path: l.path, title: l.title, desc: l.desc, ld: ldl, preset: { c: h.country, r: h.preset }, heading: l.heading, summary: l.summary, lang: l.lang, alts }));
      localPaths.push(l.path);
    }
    const langLinks = locals.length ? `<p class="bc">${locals.map((l) => `<a href="${site}${l.path}" hreflang="${LOCALES[l.lang].html}" translate="no">${LOCALES[l.lang].name}</a>`).join(' · ')}</p>` : '';
    await writeFile(`${outDir}/${h.path}index.html`, HOME ? regionPage(HOME, { site, path: h.path, title, desc, ld, preset: { c: h.country, r: h.preset, ...(h.country === 'KR' ? { rl: h.name } : {}) }, heading, summary: summary + langLinks, alts }) : page({ site, path: h.path, title, desc, body, ld }));
  }

  // 전체 목록: 나라 > 지역 > 골프장. 검색엔진이 모든 골프장 페이지로 따라 들어올 수 있게 합니다.
  const groups = {};
  for (const e of entries) ((groups[e.c.country] ??= {})[e.c.area.split(' > ')[0]] ??= []).push(e);
  const order = Object.keys(COUNTRY).filter((k) => groups[k]);
  const listBody = `<p class="bc"><a href="${site}">티고다</a> › 골프장 목록</p>
<h1>골프장 그린피 비교 목록</h1>
<p class="alt">${order.map((k) => `${COUNTRY[k][1]} ${Object.values(groups[k]).flat().length.toLocaleString('ko-KR')}곳`).join(' · ')}. 골프장 이름을 누르면 날짜별 최저가와 예약처를 볼 수 있어요.</p>
${order.map((k) => `<h2 id="${COUNTRY[k][0]}">${COUNTRY[k][1]}</h2>
${(() => { const hs = hubs.filter((h) => h.country === k).sort((a, b) => b.list.length - a.list.length); return hs.length ? `<p>지역별 최저가: ${hs.map((h) => `<a href="${site}${h.path}">${esc(h.name)} 골프장</a>`).join(' · ')}</p>` : ''; })()}
${Object.entries(groups[k]).sort(([a], [b]) => a.localeCompare(b, 'ko')).map(([area, list]) => `<h3>${esc(area)} <small>${list.length}곳</small></h3>
<ul class="list">${list.sort((a, b) => a.c.name.localeCompare(b.c.name, 'ko')).map((e) => `<li><a href="${site}${e.path}">${esc(e.c.name)}</a></li>`).join('')}</ul>`).join('\n')}`).join('\n')}`;
  await mkdir(`${outDir}/golf`, { recursive: true });
  await writeFile(`${outDir}/golf/index.html`, page({ site, path: 'golf/', title: '대한민국·일본·동남아 등 세계 각국 골프장 그린피 비교 목록 | 티고다', desc: `티고다가 가격을 비교하는 골프장 ${entries.length.toLocaleString('ko-KR')}곳 목록. 나라·지역별로 골프장을 골라 날짜별 최저가와 예약처를 확인하세요.`, body: listBody }));

  // 소개 페이지: 무엇을 어떻게 비교하는지 사실만 적습니다. AI 검색이 "골프장 가격비교 사이트" 질문에 근거로 쓰기 좋게요.
  const sites = [...new Set(use.flatMap((d) => d.courses.flatMap((c) => c.offers.map((o) => o.site.replace(/\s*(조인|양도)$/, '')))))].sort((a, b) => a.localeCompare(b, 'ko'));
  const counts = order.map((k) => `${COUNTRY[k][1]} ${Object.values(groups[k]).flat().length.toLocaleString('ko-KR')}곳`).join(' · ');
  const last = use[use.length - 1]?.date ?? today;
  const latestBuilt = use.map((d) => d.builtAt).filter(Boolean).sort().pop();
  const aboutBody = `<p class="bc"><a href="${site}">티고다</a> › 티고다 소개</p>
<h1>티고다 소개</h1>
<p class="alt">당신이 찾는 골프장을 더 좋은 가격에.</p>
<div class="lead">티고다는 여러 골프 예약 사이트에 공개된 그린피를 골프장·날짜별로 모아, 1인이 실제로 내는 금액 기준으로 나란히 비교해 주는 골프장 가격비교 서비스예요. 예약은 가장 좋은 조건의 예약처에서 직접 하시면 돼요.</div>
<h2>지금 비교하는 범위</h2>
<p>골프장 ${entries.length.toLocaleString('ko-KR')}곳 (${counts}), 라운드 날짜 ${use.length}일치 (${dlabel(use[0]?.date ?? today)} ~ ${dlabel(last)}). 마지막 조사 ${esc(kstStamp(latestBuilt))} (한국 시간).</p>
<h2>가격을 모으는 예약처 (${sites.length}곳)</h2>
<ul class="list">${sites.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<h2>가격을 모으는 방식</h2>
<p>매일 아침 각 예약 사이트에 게시된 가격을 모아요. 예약처가 수집을 막아 둔 곳은 모으지 않아요. 해외 골프장은 현지 통화 가격과 조사일 환율로 계산한 원화 참고값을 함께 보여드려요.</p>
<p><a href="${site}golf/">골프장 목록 보기</a></p>`;
  await mkdir(`${outDir}/about`, { recursive: true });
  await writeFile(`${outDir}/about/index.html`, page({ site, path: 'about/', title: '티고다 소개 | 골프장 그린피 가격비교 서비스', desc: `티고다는 골프 예약 사이트 ${sites.length}곳에 게시된 그린피를 모아 골프장 ${entries.length.toLocaleString('ko-KR')}곳(${counts})을 날짜별로 비교하는 서비스예요.`, body: aboutBody, ld: { '@context': 'https://schema.org', '@type': 'AboutPage', name: '티고다 소개', url: `${site}about/` } }));
  // AI용 안내 파일(llms.txt): 공식 표준은 아니지만 비용이 거의 없어 함께 둡니다.
  await writeFile(`${outDir}/llms.txt`, `# 티고다 (Teegoda)\n\n> 당신이 찾는 골프장을 더 좋은 가격에. 골프 예약 사이트 ${sites.length}곳에 게시된 그린피를 모아 골프장 ${entries.length}곳(${counts})을 날짜별·1인 총액 기준으로 비교하는 서비스. 매일 갱신.\n\n## 주요 페이지\n\n- [홈: 날짜·지역별 가격 비교](${site})\n- [티고다 소개: 비교 범위와 수집 방식](${site}about/)\n- [골프장 목록: 골프장별 그린피 최저가 페이지](${site}golf/)\n`);

  // 개인정보 처리방침
  await mkdir(`${outDir}/privacy`, { recursive: true });
  await writeFile(`${outDir}/privacy/index.html`, page({ site, path: 'privacy/', title: '개인정보 처리방침 | 티고다', desc: '티고다 개인정보 처리방침: 방문 통계(구글 애널리틱스·마이크로소프트 클래리티) 자동 수집 항목, 국외 이전, 거부 방법.', body: privacyBody(site) }));
  const urls = ['', 'about/', 'golf/', 'privacy/', ...hubs.map((h) => h.path), ...localPaths, ...entries.map((e) => e.path)];
  await writeFile(`${outDir}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(encodeURI(`${site}${u}`))}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // 모든 검색엔진 허용. AI 검색용 봇(ChatGPT·Claude·Perplexity 검색)도 이름으로 허용을 적어 둡니다.
  const aiSearch = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Yeti', 'Googlebot', 'Bingbot'];
  await writeFile(`${outDir}/robots.txt`, `${aiSearch.map((b) => `User-agent: ${b}\nAllow: /\n`).join('\n')}\nUser-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
  await writeKeyFile(outDir); // 네이버·빙 새 페이지 알림(IndexNow)용 열쇠 파일
  return entries.length;
}
