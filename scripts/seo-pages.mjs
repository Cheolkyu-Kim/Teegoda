// 검색엔진용 정적 페이지: 골프장마다 한 페이지(/golf/<나라>/<이름-지역>/)와 전체 목록(/golf/), sitemap.xml, robots.txt.
// 자바스크립트를 돌리지 않아도 골프장 이름·날짜별 최저가·예약처가 HTML에 그대로 보이게 만듭니다.
// 가격은 그날 수집한 실제 값만 씁니다. embed-data.mjs --split 이 부릅니다.
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { privacyBody } from './privacy-page.mjs';
// 방문 분석 애드온(GA4·클래리티): 홈과 같은 스크립트를 골프장 페이지에도 넣어 검색 유입을 셉니다.
const ANALYTICS = await readFile(new URL('../prototype/addons/analytics/analytics.js', import.meta.url), 'utf8').catch(() => '');

const COUNTRY = { KR: ['kr', '대한민국'], JP: ['jp', '일본'], TH: ['th', '태국'], VN: ['vn', '베트남'], CN: ['cn', '중국'], TW: ['tw', '대만'], PH: ['ph', '필리핀'], MY: ['my', '말레이시아'], ID: ['id', '인도네시아'], SG: ['sg', '싱가포르'], KH: ['kh', '캄보디아'], LA: ['la', '라오스'], GU: ['gu', '괌'], AU: ['au', '호주'], NZ: ['nz', '뉴질랜드'], AE: ['ae', '아랍에미리트'], OM: ['om', '오만'], MU: ['mu', '모리셔스'], LK: ['lk', '스리랑카'], US: ['us', '미국'] };
// 이름을 숨긴 골프장(비공개·가명 등)은 검색 페이지를 만들지 않아요. 검색어가 될 실제 이름이 없어서예요.
const HIDDEN = /비공개|가명|회원제_|명문회원제|서울인근/;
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
const price = (o) => o.tot ?? o.price;
// 한 골프장에 달러·바트·위안 가격이 섞여 있어서, 비교는 꼭 원화로 바꾼 값으로 합니다. 환율을 모르는 통화는 맨 뒤로 보내요.
export const krwPrice = (o, fx) => toKrw(price(o), o.cur, fx) ?? 1e15;
export const cheapest = (offers, fx) => offers.reduce((a, o) => (a && krwPrice(a, fx) <= krwPrice(o, fx) ? a : o), null);

const CSS = `*{box-sizing:border-box}html,body{margin:0}body{font:16px/1.6 "Noto Sans KR",system-ui,sans-serif;color:#0f1a14;background:#f4f6f2}
a{color:#0b5631}header{background:#0b5631}header .w{display:flex;align-items:center;height:56px}
.logo{color:#fff;text-decoration:none;font-weight:900;font-size:22px;letter-spacing:-.04em;display:flex;gap:8px;align-items:center}.logo svg{width:24px;height:24px}
.w{max-width:960px;margin:0 auto;padding:0 20px}main{padding:22px 0 48px}
.bc{font-size:14px;color:#5a6b60;margin:0 0 8px}.bc a{color:#5a6b60;text-decoration:none}.bc a:hover{text-decoration:underline}
h1{font-size:clamp(24px,4vw,34px);line-height:1.2;letter-spacing:-.03em;margin:0 0 4px}.alt{color:#5a6b60;margin:0 0 16px;font-size:15px}
.lead{background:#fff;border:1px solid #e1e7e2;border-radius:14px;padding:16px 18px;margin:0 0 22px}.lead b{font-size:20px}
h2{font-size:20px;letter-spacing:-.02em;margin:28px 0 10px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e1e7e2;border-radius:12px;overflow:hidden;font-size:15px}
th,td{padding:10px 12px;border-bottom:1px solid #eef2ef;text-align:left;vertical-align:top}th{background:#f1f5f2;font-weight:700;font-size:14px;color:#3d4d43}
.n{text-align:right}td.n{font-variant-numeric:tabular-nums;white-space:nowrap}tr.best td{background:#fffbe6}small{color:#5a6b60}
.cta{display:inline-block;margin:24px 0 0;background:#0f6b3e;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:10px}
.note{font-size:13px;color:#5a6b60;margin:14px 0 0}ul.list{columns:2 220px;padding-left:18px}ul.list li{break-inside:avoid;margin:2px 0}
footer{border-top:1px solid #e1e7e2;padding:18px 0 28px;font-size:13px;color:#5a6b60}`;
const LOGO = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#fff"/><path d="M11 19V6l7 3-7 3" fill="#ffd23f" stroke="#0b5631" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="13" cy="20" rx="6" ry="1.6" fill="#0f6b3e"/></svg>';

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

export async function buildSeoPages(days, outDir, site) {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = days.filter((d) => d.date >= today);
  const use = upcoming.length ? upcoming : days;
  // 같은 골프장(나라+이름+지역)을 날짜를 가로질러 모읍니다. 출처가 늘면 id가 바뀌어서 id 대신 이름·지역으로 묶어요.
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

  for (const e of entries) {
    const { c, cname } = e;
    const rows = e.days.map((d) => {
      const pool = [(o) => !o.guest && !o.fu && !o.h9, (o) => !o.guest && !o.fu, () => true].map((f) => d.c.offers.filter(f)).find((a) => a.length); // 숙박객 전용·9홀(하프) 플랜은 최저가에서 빼요
      const best = cheapest(pool, d.fx);
      const sites = new Set(d.c.offers.map((o) => o.site));
      return { ...d, best, sites };
    });
    const first = rows[0];
    // 가장 가까운 날짜의 예약처별 최저가
    const per = new Map();
    for (const o of first.c.offers) { if (o.guest || o.fu || o.h9) continue; const p = per.get(o.site); if (!p || krwPrice(o, first.fx) < krwPrice(p, first.fx)) per.set(o.site, o); }
    const perRows = [...per.values()].sort((a, b) => krwPrice(a, first.fx) - krwPrice(b, first.fx));
    const alt = [c.nameEn, c.nameJa].filter(Boolean).join(' · ');
    const areaTxt = (c.area + (c.sub ? ' > ' + c.sub : '')).replace(/ > /g, ' ');
    const bestTxt = `${dlabel(first.date)} 최저 ${money(price(first.best), first.best.cur, first.fx).replace(/<[^>]+>/g, '')}`;
    const title = `${c.name} 그린피 최저가 비교 (${lastArea(c.area)}) | 티고다`;
    const desc = `${c.name}${alt ? `(${alt})` : ''} ${areaTxt} 골프장 그린피를 예약 사이트 ${per.size}곳에서 모아 비교했어요. ${bestTxt}. 날짜별 최저가와 예약처를 한눈에 확인하세요.`;
    const crumbs = [['티고다', site], ['골프장 목록', `${site}golf/`], [cname, `${site}golf/#${e.cc}`]];
    const body = `<p class="bc">${crumbs.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' › ')} › ${esc(c.area.replace(/ > /g, ' › '))}</p>
<h1>${esc(c.name)} 그린피 최저가 비교</h1>
<p class="alt">${esc(areaTxt)}${alt ? ` · ${esc(alt)}` : ''}${c.near ? ` · ${esc(c.near)}` : ''}</p>
<div class="lead"><b>${dlabel(first.date)} 최저 ${money(price(first.best), first.best.cur, first.fx)}</b><br>
예약처 ${per.size}곳(${esc([...per.keys()].join(', '))})의 공개 가격을 모았어요. <small>조사 시각 ${esc(kstStamp(first.builtAt))} (한국 시간)</small></div>
<h2>${dlabel(first.date)} 예약처별 최저가</h2>
<table><thead><tr><th>예약처</th><th>내용</th><th class="n">가격(1인)</th></tr></thead><tbody>
${perRows.map((o, i) => {
    const u = offerUrl(first.c, o);
    const what = [o.time, o.layout, o.plan].filter(Boolean).join(' · ');
    return `<tr${i === 0 ? ' class="best"' : ''}><td>${u ? `<a href="${esc(u)}" rel="nofollow sponsored noopener" target="_blank">${esc(o.site)}</a>` : esc(o.site)}</td><td>${esc(what)}</td><td class="n">${money(price(o), o.cur, first.fx)}</td></tr>`;
  }).join('\n')}
</tbody></table>
${rows.length > 1 ? `<h2>날짜별 최저가</h2>
<table><thead><tr><th>날짜</th><th>최저가 예약처</th><th class="n">예약처 수</th><th class="n">최저가(1인)</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${dlabel(r.date)}</td><td>${esc(r.best.site)}</td><td class="n">${r.sites.size}곳</td><td class="n">${money(price(r.best), r.best.cur, r.fx)}</td></tr>`).join('\n')}
</tbody></table>` : ''}
<a class="cta" data-ev="seo_cta_click" href="${site}">티고다에서 다른 날짜·주변 골프장과 비교하기</a>
<p class="note">가격은 각 예약 사이트에 게시된 값을 조사 시각에 모은 것이에요. 실제 예약 가격과 잔여 티타임은 예약처에서 확인해 주세요.${first.best.cur !== 'KRW' ? ' 원화는 조사일 환율로 계산한 참고 값이에요.' : ''}</p>`;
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

  // 전체 목록: 나라 > 지역 > 골프장. 검색엔진이 모든 골프장 페이지로 따라 들어올 수 있게 합니다.
  const groups = {};
  for (const e of entries) ((groups[e.c.country] ??= {})[e.c.area.split(' > ')[0]] ??= []).push(e);
  const order = Object.keys(COUNTRY).filter((k) => groups[k]);
  const listBody = `<p class="bc"><a href="${site}">티고다</a> › 골프장 목록</p>
<h1>골프장 그린피 비교 목록</h1>
<p class="alt">${order.map((k) => `${COUNTRY[k][1]} ${Object.values(groups[k]).flat().length.toLocaleString('ko-KR')}곳`).join(' · ')}. 골프장 이름을 누르면 날짜별 최저가와 예약처를 볼 수 있어요.</p>
${order.map((k) => `<h2 id="${COUNTRY[k][0]}">${COUNTRY[k][1]}</h2>
${Object.entries(groups[k]).sort(([a], [b]) => a.localeCompare(b, 'ko')).map(([area, list]) => `<h3>${esc(area)} <small>${list.length}곳</small></h3>
<ul class="list">${list.sort((a, b) => a.c.name.localeCompare(b.c.name, 'ko')).map((e) => `<li><a href="${site}${e.path}">${esc(e.c.name)}</a></li>`).join('')}</ul>`).join('\n')}`).join('\n')}`;
  await mkdir(`${outDir}/golf`, { recursive: true });
  await writeFile(`${outDir}/golf/index.html`, page({ site, path: 'golf/', title: '대한민국·일본·태국 골프장 그린피 비교 목록 | 티고다', desc: `티고다가 가격을 비교하는 골프장 ${entries.length.toLocaleString('ko-KR')}곳 목록. 나라·지역별로 골프장을 골라 날짜별 최저가와 예약처를 확인하세요.`, body: listBody }));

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
  const urls = ['', 'about/', 'golf/', 'privacy/', ...entries.map((e) => e.path)];
  await writeFile(`${outDir}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(encodeURI(`${site}${u}`))}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // 모든 검색엔진 허용. AI 검색용 봇(ChatGPT·Claude·Perplexity 검색)도 이름으로 허용을 적어 둡니다.
  const aiSearch = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Yeti', 'Googlebot', 'Bingbot'];
  await writeFile(`${outDir}/robots.txt`, `${aiSearch.map((b) => `User-agent: ${b}\nAllow: /\n`).join('\n')}\nUser-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
  return entries.length;
}
