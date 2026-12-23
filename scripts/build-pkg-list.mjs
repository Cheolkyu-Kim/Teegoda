// 원가계산기 알파: 나라별 골프 패키지 목록 화면(list.html). collectors/packages/fetch.mjs 결과로 만들어요.
// 사용: node scripts/build-pkg-list.mjs <packages.json> <출력 폴더>
import { readFileSync, writeFileSync } from 'node:fs';
const [src, out] = process.argv.slice(2);
let j = { items: [], sellers: {} }; try { j = JSON.parse(readFileSync(src, 'utf8')); } catch {}
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ORDER = ['일본', '태국', '베트남', '필리핀', '중국·홍콩·마카오', '대만', '말레이시아', '라오스', '캄보디아', '인도네시아·싱가포르', '괌·사이판', '하와이·미주', '호주·뉴질랜드', '유럽·중동', '기타'];
const by = {}; for (const x of j.items) (by[x.country] ||= []).push(x);
const cs = Object.keys(by).sort((a, z) => (ORDER.indexOf(a) + 99 * (ORDER.indexOf(a) < 0)) - (ORDER.indexOf(z) + 99 * (ORDER.indexOf(z) < 0)));
for (const c of cs) by[c].sort((a, z) => (a.price ?? 9e9) - (z.price ?? 9e9));
const won = (n) => (n ? n.toLocaleString('ko-KR') + '원~' : '가격 확인 필요');
const sellers = Object.entries(j.sellers || {}).map(([k, v]) => `${esc(k)} ${v.ok ? v.n + '개' : '못 읽음'}`).join(' · ');
const kst = j.builtAt ? new Date(new Date(j.builtAt).getTime() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '';
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>골프 패키지 모아보기 (알파)</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;margin:0;color:#111;background:#f6f7f6}
.w{max-width:860px;margin:0 auto;padding:16px}h1{font-size:20px;margin:6px 0 4px}.msg{color:#555;font-size:13px;margin:4px 0}
nav{position:sticky;top:0;background:#f6f7f6;padding:8px 0;display:flex;gap:6px;overflow-x:auto;white-space:nowrap;z-index:2}
nav a{padding:6px 10px;border-radius:16px;background:#fff;border:1px solid #ddd;font-size:13px;color:#111;text-decoration:none}
h2{font-size:17px;margin:20px 0 8px}ul{list-style:none;margin:0;padding:0}li{background:#fff;border:1px solid #e3e3e3;border-radius:10px;padding:10px 12px;margin:0 0 8px}
.t{font-size:14px;line-height:1.4;word-break:keep-all}.m{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px;font-size:13px;color:#444}
.p{font-weight:700;color:#0f6b3e}.s{background:#eef3ef;border-radius:6px;padding:1px 6px}.m a{color:#0f6b3e}
.fl{display:flex;gap:6px;margin:8px 0}.fl select,.fl input{padding:6px;border:1px solid #ccc;border-radius:6px;font-size:13px}</style></head><body><div class="w">
<h1>골프 패키지 모아보기 <small style="font-size:12px;color:#888">알파</small></h1>
<p class="msg">${esc(sellers)} · ${esc(kst)} 기준. 가격은 각 업체 목록에 적힌 1인 최저 출발가(항공 유류할증료·세금은 대부분 포함, 일부 상품은 불포함)라서 날짜·인원에 따라 달라요. <b>캐디피·카트비·캐디팁·가이드 경비처럼 현지에서 따로 내는 비용은 빠져 있는 상품이 많아요.</b> '상품 보기'의 불포함 사항을 꼭 확인해 주세요. '원가 계산'을 누르면 같은 일정을 직접 예약했을 때 비용을 계산해요.</p>
<div class="fl"><select id="sl"><option value="">모든 업체</option>${Object.keys(j.sellers || {}).map((s) => `<option>${esc(s)}</option>`).join('')}</select><input id="q" placeholder="지역·골프장 검색 (예: 파타야)"></div>
<nav>${cs.map((c) => `<a href="#c-${encodeURIComponent(c)}">${esc(c)} ${by[c].length}</a>`).join('')}</nav>
${cs.map((c) => `<h2 id="c-${encodeURIComponent(c)}">${esc(c)} <span class="msg">${by[c].length}개</span></h2><ul>${by[c].map((x) => `<li data-s="${esc(x.seller)}" data-k="${esc((x.title + ' ' + (x.region || '')).toLowerCase())}"><div class="t">${esc(x.title)}</div><div class="m"><span class="p">${won(x.price)}</span>${x.nights ? `<span>${x.nights}박${x.days ? ' ' + x.days + '일' : ''}</span>` : ''}<span class="s">${esc(x.seller)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">상품 보기</a><a href="./?url=${encodeURIComponent(x.url)}&c=${encodeURIComponent(x.country)}&t=${encodeURIComponent(x.title)}">원가 계산</a></div></li>`).join('')}</ul>`).join('')}
<script>const f=()=>{const s=document.getElementById('sl').value,q=document.getElementById('q').value.trim().toLowerCase();document.querySelectorAll('li').forEach(li=>{li.hidden=(s&&li.dataset.s!==s)||(q&&!li.dataset.k.includes(q))})};document.getElementById('sl').onchange=f;document.getElementById('q').oninput=f;</script>
</div></body></html>`;
writeFileSync(`${out}/list.html`, html);
console.log('패키지 목록 화면', j.items.length, '개', cs.map((c) => `${c} ${by[c].length}`).join(', '));
