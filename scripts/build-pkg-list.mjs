// 원가계산기 알파: 나라별 골프 패키지 목록 화면(list.html). collectors/packages/fetch.mjs 결과로 만들어요.
// 사용: node scripts/build-pkg-list.mjs <packages.json> <출력 폴더>
import { readFileSync, writeFileSync } from 'node:fs';
import { localTotal } from '../collectors/packages/localfee.mjs';
// 세 번째 인자: 사이트 일자 파일(real-YYYY-MM-DD.json) — 그 안의 환율(fx.krw)로 현지 비용을 원화로 바꿔요. 사이트 가격과 같은 환율이에요.
const [src, out, dayFile] = process.argv.slice(2);
let FX = {}; try { FX = JSON.parse(readFileSync(dayFile, 'utf8')).fx || {}; } catch {}
let j = { items: [], sellers: {} }; try { j = JSON.parse(readFileSync(src, 'utf8')); } catch {}
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ORDER = ['일본', '태국', '베트남', '필리핀', '중국·홍콩·마카오', '대만', '말레이시아', '라오스', '캄보디아', '인도네시아·싱가포르', '괌·사이판', '하와이·미주', '호주·뉴질랜드', '유럽·중동', '기타'];
const by = {}; for (const x of j.items) (by[x.country] ||= []).push(x);
const cs = Object.keys(by).sort((a, z) => (ORDER.indexOf(a) + 99 * (ORDER.indexOf(a) < 0)) - (ORDER.indexOf(z) + 99 * (ORDER.indexOf(z) < 0)));
for (const c of cs) by[c].sort((a, z) => (a.price ?? 9e9) - (z.price ?? 9e9));
const KN = { caddie: '캐디피', cart: '카트비', tip: '캐디팁', transfer: '미팅·샌딩비' };
const kn = (k) => k.split('+').map((x) => KN[x] || x).join('·');
const CS = { USD: '$', THB: '바트', CNY: '위안', PHP: '페소', VND: '동', JPY: '엔', MYR: '링깃', TWD: '대만달러', KRW: '원' };
const amt = (f) => (f.cur === 'USD' ? '$' + f.n : f.n.toLocaleString('ko-KR') + (CS[f.cur] || ' ' + f.cur));
const r1k = (n) => Math.round(n / 1000) * 1000;
// 현지 지불 비용 칸: 읽은 금액만, 계산식과 원문을 펼쳐 볼 수 있게.
function feeCell(x) {
  if (x.seller === '하나투어' || !('fees' in x)) return '<div class="f u">현지 비용 미확인</div>';
  const L = localTotal({ fees: x.fees, unpriced: x.unpriced || [] }, x.rounds, FX);
  const det = (L.parts || x.fees || []).map((f) => `<li>${esc(kn(f.kind))} ${esc(amt(f))}${f.per === 'round' ? ` (${f.holes}홀당)` : ' (1회)'}${f.times ? ` × ${f.times}${f.per === 'round' ? '회' : ''} ≈ ${(f.krw || 0).toLocaleString('ko-KR')}원` : ''} <span class="o">원문: ${esc(f.line)}</span></li>`).join('');
  const more = det ? `<details><summary>계산 보기</summary><ul class="d">${det}</ul><p class="o">환율은 티고다 가격표와 같은 값이에요. 범위로 적힌 금액은 높은 쪽으로 계산했어요.</p></details>` : '';
  // 못 찾은 것과 없는 것은 달라요(상세 설명 이미지에만 있을 수 있음). 합계는 만들지 않아요.
  if (L.state === 'none') return '<div class="f u">불포함 사항에서 골프 현지 비용을 못 찾았어요 (상품 보기에서 확인)</div>';
  if (L.state === 'ok') return `<div class="f">현지 지불 약 ${L.krw.toLocaleString('ko-KR')}원 (${esc([...new Set(L.parts.map((f) => kn(f.kind)))].join('·'))}) · <b>합계 약 ${(r1k((x.price || 0) + L.krw)).toLocaleString('ko-KR')}원~</b>${more}</div>`;
  if (L.state === 'partial') return `<div class="f">현지 지불 약 ${L.krw.toLocaleString('ko-KR')}원 + ${esc(L.unpriced.map(kn).join('·'))} 금액 미확인(금액이 없거나 인원에 따라 다름) · <b>합계 약 ${(r1k((x.price || 0) + L.krw)).toLocaleString('ko-KR')}원 이상</b>${more}</div>`;
  if (L.state === 'perRound') { const per = x.fees.filter((f) => f.per === 'round'); return `<div class="f">현지 지불 ${L.per18 ? `18홀마다 약 ${L.per18.toLocaleString('ko-KR')}원` : ''} (${esc(per.map((f) => kn(f.kind) + ' ' + amt(f) + '/' + f.holes + '홀').join(', '))}) · <span class="o">라운드 수를 못 읽어 합계는 미확인</span>${more}</div>`; }
  return `<div class="f u">현지 비용 미확인${L.why ? ' (' + esc(L.why) + ')' : ''}</div>`;
}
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
.f{font-size:13px;margin-top:6px;color:#333}.f.u{color:#999}.f details{display:inline}.f summary{display:inline;cursor:pointer;color:#0f6b3e;margin-left:6px}.d{margin:4px 0 0 0;padding:0}.d li{border:0;padding:2px 0;margin:0;background:none}.o{color:#888;font-size:12px}
.fl{display:flex;gap:6px;margin:8px 0}.fl select,.fl input{padding:6px;border:1px solid #ccc;border-radius:6px;font-size:13px}</style></head><body><div class="w">
<h1>골프 패키지 모아보기 <small style="font-size:12px;color:#888">알파</small></h1>
<p class="msg">${esc(sellers)} · ${esc(kst)} 기준. 가격은 각 업체 목록에 적힌 1인 최저 출발가(항공 유류할증료·세금은 대부분 포함, 일부 상품은 불포함)라서 날짜·인원에 따라 달라요. <b>캐디피·카트비·캐디팁·가이드 경비처럼 현지에서 따로 내는 비용은 빠져 있는 상품이 많아요.</b> '상품 보기'의 불포함 사항을 꼭 확인해 주세요. '원가 계산'을 누르면 같은 일정을 직접 예약했을 때 비용을 계산해요.</p>
<div class="fl"><select id="sl"><option value="">모든 업체</option>${Object.keys(j.sellers || {}).map((s) => `<option>${esc(s)}</option>`).join('')}</select><input id="q" placeholder="지역·골프장 검색 (예: 파타야)"></div>
<nav>${cs.map((c) => `<a href="#c-${encodeURIComponent(c)}">${esc(c)} ${by[c].length}</a>`).join('')}</nav>
${cs.map((c) => `<h2 id="c-${encodeURIComponent(c)}">${esc(c)} <span class="msg">${by[c].length}개</span></h2><ul>${by[c].map((x) => `<li data-s="${esc(x.seller)}" data-k="${esc((x.title + ' ' + (x.region || '')).toLowerCase())}"><div class="t">${esc(x.title)}</div><div class="m"><span class="p">${won(x.price)}</span>${x.nights ? `<span>${x.nights}박${x.days ? ' ' + x.days + '일' : ''}</span>` : ''}<span class="s">${esc(x.seller)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">상품 보기</a><a href="./?url=${encodeURIComponent(x.url)}&c=${encodeURIComponent(x.country)}&t=${encodeURIComponent(x.title)}">원가 계산</a></div>${feeCell(x)}</li>`).join('')}</ul>`).join('')}
<script>const f=()=>{const s=document.getElementById('sl').value,q=document.getElementById('q').value.trim().toLowerCase();document.querySelectorAll('li').forEach(li=>{li.hidden=(s&&li.dataset.s!==s)||(q&&!li.dataset.k.includes(q))})};document.getElementById('sl').onchange=f;document.getElementById('q').oninput=f;</script>
</div></body></html>`;
writeFileSync(`${out}/list.html`, html);
console.log('패키지 목록 화면', j.items.length, '개', cs.map((c) => `${c} ${by[c].length}`).join(', '));
