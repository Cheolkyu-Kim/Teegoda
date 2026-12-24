// 원가계산기 알파: 골프 패키지 모아보기(list.html). 티고다 메인 화면과 같은 모양이에요(2026-12-24 사용자 요청).
//  첫 화면: 국가·출발월·일정으로 패키지 검색 → 그 아래 추천 패키지 → "여기 없는 상품은 링크 넣기"(계산기로 이동).
//  검색 결과: 여행사별 패키지 카드. 상품가 + 현지에서 따로 내는 비용 = 1인 총액, 같은 조건 상품끼리 총액 순위.
//  원칙: 읽은 금액만 더해요. 못 읽은 건 '미확인'. 차이를 여행사 마진이라고 부르지 않아요. 통화는 모두 원화로 바꾼 뒤 비교해요.
// 사용: node scripts/build-pkg-list.mjs <packages.json> <출력 폴더> <사이트 일자 파일(real-YYYY-MM-DD.json, 환율)>
import { readFileSync, writeFileSync } from 'node:fs';
import { localTotal } from '../collectors/packages/localfee.mjs';

const [src, out, dayFile] = process.argv.slice(2);
let FX = {}; try { FX = JSON.parse(readFileSync(dayFile, 'utf8')).fx || {}; } catch {}
let j = { items: [], sellers: {} }; try { j = JSON.parse(readFileSync(src, 'utf8')); } catch {}
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ORDER = ['일본', '태국', '베트남', '필리핀', '중국·홍콩·마카오', '대만', '말레이시아', '라오스', '캄보디아', '인도네시아·싱가포르', '괌·사이판', '하와이·미주', '호주·뉴질랜드', '유럽·중동', '기타'];
const KN = { caddie: '캐디피', cart: '카트비', tip: '캐디팁', transfer: '미팅·샌딩비' };
const kn = (k) => k.split('+').map((x) => KN[x] || x).join('·');
const CS = { USD: '$', THB: '바트', CNY: '위안', PHP: '페소', VND: '동', JPY: '엔', MYR: '링깃', TWD: '대만달러', KRW: '원' };
const amt = (f) => (f.cur === 'USD' ? '$' + f.n : f.n.toLocaleString('ko-KR') + (CS[f.cur] || ' ' + f.cur));
const r1k = (n) => Math.round(n / 1000) * 1000;

// 상품마다 화면에 쓸 값만 추려요. 현지 비용 상태(st): ok 합계 확인 / partial 일부 금액 미확인 / perRound 라운드 수 모름 / none 못 찾음 / unknown 미확인.
const items = j.items.filter((x) => x.price > 0).map((x) => {
  let L = { state: 'unknown' };
  if (x.seller !== '하나투어' && 'fees' in x) L = localTotal({ fees: x.fees, unpriced: x.unpriced || [] }, x.rounds, FX);
  const parts = L.parts || (L.state === 'perRound' ? x.fees : []) || [];
  const det = parts.map((f) => `${kn(f.kind)} ${amt(f)}${f.per === 'round' ? ` (${f.holes}홀당)` : ' (1회)'}${f.times ? ` × ${f.times}${f.per === 'round' ? '회' : ''} ≈ ${(f.krw || 0).toLocaleString('ko-KR')}원` : ''}|${f.line}`);
  const tot = L.state === 'ok' || L.state === 'partial' ? r1k(x.price + L.krw) : null;
  return {
    s: x.seller, t: x.title, u: x.url, p: x.price, n: x.nights || null, d: x.days || null, c: ORDER.includes(x.country) ? x.country : '기타',
    r: x.rounds ? x.rounds.rounds : null, st: L.state, lk: L.krw ?? null, per18: L.per18 ?? null,
    kinds: [...new Set(parts.map((f) => kn(f.kind)))], unk: (L.unpriced || []).map(kn), det, tot, mo: x.months || null, dy: x.diy || null,
  };
});

// 같은 국가·같은 박수 상품끼리 1인 총액 순위(합계가 확인된 상품만, 3개 이상일 때만).
const peers = {};
for (const x of items) if (x.st === 'ok' && x.n) (peers[x.c + '|' + x.n] ||= []).push(x);
for (const g of Object.values(peers)) {
  if (g.length < 3) continue;
  g.sort((a, z) => a.tot - z.tot);
  const med = g[Math.floor(g.length / 2)].tot;
  g.forEach((x, i) => { x.rank = i + 1; x.of = g.length; x.med = med; });
}
// 추천 패키지: 현지 비용까지 합계가 확인됐고, 같은 조건 상품 중 총액이 낮은 편(중간값 이하)인 상품. 국가마다 고르게.
const rec = [];
const recBy = {};
for (const x of items.filter((x) => x.rank && x.tot < x.med).sort((a, z) => a.tot / a.med - z.tot / z.med)) (recBy[x.c] ||= []).push(x);
for (let k = 0; rec.length < 8 && k < 4; k++) for (const c of ORDER) { const g = recBy[c]; if (g && g[k] && rec.length < 8) rec.push(g[k]); }

const counts = {}; for (const x of items) counts[x.c] = (counts[x.c] || 0) + 1;
const countries = ORDER.filter((c) => counts[c]);
const sellers = Object.entries(j.sellers || {}).filter(([, v]) => v.ok).map(([k]) => k);
const kst = j.builtAt ? new Date(new Date(j.builtAt).getTime() + 9 * 3600e3).toISOString().slice(0, 10) : '';
const nOk = items.filter((x) => x.st === 'ok').length;
const DATA = JSON.stringify({ items, rec: rec.map((x) => items.indexOf(x)), countries, counts, sellers, kst }).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>티고다 골프 패키지 비교 (알파)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
:root{color-scheme:light;--bg:#f4f6f2;--card:#fff;--ink:#0f1a14;--sub:#5a6b60;--line:#e1e7e2;--green:#0f6b3e;--green2:#0b5631;--soft:#e7f3ec;--best:#ffd23f;--bestink:#3a2d00;--red:#d6402b;--g3a:#1fa463;--g3b:#0b5631;
--clay:inset 0 2px 0 #ffffffe6,inset 0 -3px 0 #0b56310d,0 14px 30px -16px #0b563166,0 3px 8px -4px #0b563126}
*{box-sizing:border-box;min-width:0}html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.55 "Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,"Noto Sans KR",sans-serif;overflow-x:clip}
button,input,select{font:inherit;color:inherit}
.wrap{max-width:1080px;margin:0 auto;padding:0 max(16px,4vw)}
header{background:var(--green2);color:#fff}header .wrap{display:flex;align-items:center;gap:10px;height:56px}
.logo{font-weight:900;font-size:24px;letter-spacing:-.04em;color:#fff;text-decoration:none}.tag{font-size:12px;background:#ffffff22;border-radius:6px;padding:2px 7px}
header a.calc{margin-left:auto;color:#d7eadf;font-size:14px;text-decoration:none;padding:6px 10px;border-radius:10px}header a.calc:hover{background:#ffffff1a}
.hero{position:relative;z-index:5;color:#fff;padding:22px 0 26px;background:radial-gradient(38% 70% at 88% 8%,#9af3c0aa,transparent 70%),radial-gradient(40% 70% at 6% 110%,#ffe48a55,transparent 70%),linear-gradient(160deg,#25ad68 0%,#149055 50%,#0c6d3d 100%)}
.hero .ey{margin:0 0 2px;font-size:13px;color:#e3f7ea;font-weight:600}
.hero h1{font-size:clamp(22px,3.4vw,32px);line-height:1.35;letter-spacing:-.03em;margin:0 0 14px;font-weight:900;text-wrap:balance;text-shadow:0 2px 0 #0002}
.hero h1 .hl{background:linear-gradient(90deg,#a9f5cb,#e9ffa8 55%,#ffe36b);-webkit-background-clip:text;background-clip:text;color:transparent}
form.search{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) auto;gap:6px;background:linear-gradient(180deg,#fff,#f3f8f5);color:#0f1a14;border-radius:24px;padding:8px;box-shadow:inset 0 2px 0 #fff,inset 0 -4px 0 #0b56310f,0 26px 50px -22px #052e1acc,0 6px 14px -6px #052e1a55}
.f{display:flex;flex-direction:column;padding:6px 12px;border-radius:14px}.f:hover,.f:focus-within{background:linear-gradient(180deg,#f3f8f5,#e9f3ed)}
.f label{font-size:13px;color:#5a6b60;font-weight:500}.f select{border:0;background:transparent;font-size:16px;font-weight:700;padding:2px 0;outline:none;width:100%;color:#0f1a14;-webkit-appearance:none;appearance:none}
.go{position:relative;overflow:hidden;border:0;border-radius:18px;color:var(--bestink);font-weight:900;font-size:17px;padding:0 24px;min-height:52px;cursor:pointer;background:linear-gradient(180deg,#fff08a 0%,#ffd23f 48%,#f6b700 100%);box-shadow:inset 0 2px 0 #fffc,inset 0 -5px 0 #e0a000,0 10px 20px -8px #a66f00aa}
.go:active{transform:translateY(2px)}
.stats{display:flex;gap:18px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px;font-size:13px;color:#e3f7ea}.stats b{color:#fff;font-size:15px}.stats span{white-space:nowrap}
@media(max-width:760px){form.search{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.f.fc{grid-column:1/-1}.go{grid-column:1/-1}.stats{justify-content:flex-start;gap:12px}}
section.blk{margin:22px 0 8px}.eb{font-size:13px;color:var(--green);font-weight:700}.sech{font-size:20px;letter-spacing:-.02em;margin:2px 0 4px}.lead{color:var(--sub);font-size:14px;margin:0 0 12px}
.recs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.rec{display:flex;flex-direction:column;gap:4px;text-align:left;padding:14px;border:0;border-radius:22px;background:linear-gradient(180deg,var(--card),color-mix(in srgb,var(--card) 94%,var(--green)));box-shadow:var(--clay);cursor:pointer;color:var(--ink)}
.rec:hover{transform:translateY(-2px)}.rec .cc{align-self:flex-start;font-size:12px;font-weight:800;color:var(--green);background:var(--soft);border-radius:8px;padding:2px 8px}
.rec b{font-size:14px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.rec small{font-size:12px;color:var(--sub)}.rec .rp{margin-top:auto;padding-top:6px;text-align:right}.rec .rp strong{font-size:18px;font-weight:900}.rec .rp em{display:block;font-style:normal;font-size:12px;color:#15803d;font-weight:700}
@media(max-width:900px){.recs{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.rec{padding:12px}}
.urlbox{background:var(--card);border-radius:22px;box-shadow:var(--clay);padding:18px;margin:26px 0}
.urlbox form{display:flex;gap:8px;margin-top:10px}.urlbox input{flex:1;border:0;border-radius:14px;padding:12px 14px;font-size:15px;background:#f1f5f2;box-shadow:inset 0 2px 4px #0b563114;outline:none}
.urlbox input:focus{box-shadow:inset 0 0 0 2px var(--green)}.urlbox button{border:0;border-radius:14px;padding:0 18px;font-weight:800;color:#fff;cursor:pointer;background:linear-gradient(180deg,var(--g3a),var(--g3b));box-shadow:inset 0 2px 0 #ffffff55,inset 0 -3px 0 #0003}
.urlbox .ex{font-size:12px;color:var(--sub);margin:8px 0 0}
@media(max-width:600px){.urlbox form{flex-direction:column}.urlbox button{min-height:46px}}
.how{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;background:var(--card);border-radius:22px;box-shadow:var(--clay);margin:0 0 30px;overflow:hidden}
.how div{padding:16px 18px;border-left:1px solid var(--line)}.how div:first-child{border-left:0}.how b{display:block;font-size:15px;margin-bottom:2px}.how p{margin:0;font-size:13px;color:var(--sub)}
@media(max-width:760px){.how{grid-template-columns:minmax(0,1fr)}.how div{border-left:0;border-top:1px solid var(--line)}.how div:first-child{border-top:0}}
/* 검색 결과 */
#res[hidden],#land[hidden]{display:none}
.rhead{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px;margin:20px 0 6px}.rhead h2{font-size:20px;margin:0;letter-spacing:-.02em}.rhead .sub{color:var(--sub);font-size:14px}
.rhead select{margin-left:auto;border:0;border-radius:12px;background:var(--card);box-shadow:var(--clay);padding:8px 10px;font-size:14px}
.note{font-size:13px;color:var(--sub);background:#fff8e1;border-radius:14px;padding:10px 12px;margin:6px 0 12px}
.chips{display:flex;gap:6px;overflow-x:auto;padding:4px 2px 8px;scrollbar-width:none}.chip{flex:none;border:0;background:var(--card);border-radius:999px;padding:7px 12px;font-size:14px;cursor:pointer;min-height:36px;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #0b563112,0 3px 8px -4px #0b563140;white-space:nowrap}
.chip[aria-pressed=true]{background:linear-gradient(180deg,var(--g3a),var(--g3b));color:#fff}
.card{display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-template-areas:'info pr' 'diy pr';grid-template-rows:auto 1fr;background:linear-gradient(180deg,var(--card),color-mix(in srgb,var(--card) 94%,var(--green)));border-radius:22px;box-shadow:var(--clay);margin-bottom:14px;overflow:hidden}
.card .info{grid-area:info;padding:16px 18px}.card>.diy{grid-area:diy;align-self:end;margin:0 18px 16px;padding:12px 14px;border-radius:16px;background:#f6f9f7;font-size:13px;color:var(--sub);display:flex;flex-direction:column;gap:4px}.card>.diy b{color:var(--ink);font-size:14px}.card>.diy b.est{font-size:11px;color:#9a3412;background:#ffedd5;border-radius:6px;padding:1px 5px}.card>.diy .row{display:flex;justify-content:space-between;gap:10px}.card>.diy .row span:last-child{color:var(--ink);white-space:nowrap;flex:none}.card>.diy .sm{font-weight:700;border-top:1px solid var(--line);padding-top:4px}.card>.diy .rs{font-weight:800;color:var(--ink);background:#eaf2ff;border-radius:10px;padding:7px 10px;margin-top:2px}.card>.diy .o{margin:0;font-size:12px}.card .sel{display:inline-block;font-size:12px;font-weight:800;color:#fff;background:#2b3a31;border-radius:8px;padding:2px 8px;margin-right:6px}
.card h3{font-size:16px;line-height:1.4;margin:8px 0 6px;word-break:keep-all}.card .meta{display:flex;flex-wrap:wrap;gap:5px}.card .meta span{font-size:12.5px;border-radius:7px;padding:3px 8px;background:#f1f4f2;color:#3a4a40}
.card .links{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.card .links a{font-size:14px;font-weight:700;text-decoration:none;border-radius:12px;padding:8px 12px}
.card .links .pv{background:#f1f5f2;color:var(--ink)}.card .links .cl{color:#fff;background:linear-gradient(180deg,var(--g3a),var(--g3b));box-shadow:inset 0 2px 0 #ffffff55,inset 0 -3px 0 #0003}
.card .pr{grid-area:pr;padding:16px 18px;border-left:1px solid var(--line);display:flex;flex-direction:column;gap:4px;font-size:14px}
.pr .row{display:flex;justify-content:space-between;gap:8px}.pr .row span:last-child{white-space:nowrap;flex:none}.pr .row span:first-child{color:var(--sub)}.pr .row.u span:last-child{color:#9aa6a0}
.pr .tot{margin-top:4px;padding:10px 12px;border-radius:14px;background:linear-gradient(180deg,#f2faf5,#dff1e6);display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.pr .tot b{font-size:22px;font-weight:900;letter-spacing:-.02em}.pr .tot.u{background:#f3f4f3}.pr .tot.u b{font-size:15px;color:#6b7a71;font-weight:700}
.pr .rk{font-size:13px;font-weight:700;color:#15803d}.pr .rk.hi{color:#b45309}.pr .diy{font-size:12.5px;color:var(--sub);border-top:1px dashed var(--line);padding-top:8px;margin-top:6px;display:flex;flex-direction:column;gap:3px}.pr .diy b{color:var(--ink);font-size:13px}.pr .diy .row span:last-child{color:var(--ink);white-space:nowrap}.pr .diy .sm{font-weight:700}.pr .diy .rs{font-weight:800;color:var(--ink);background:#eef6ff;border-radius:10px;padding:6px 8px;margin-top:2px}.pr .diy .o{margin:0;font-size:12px;color:var(--sub)}
.pr details{font-size:12.5px;color:var(--sub)}.pr summary{cursor:pointer;color:var(--green);font-weight:600}.pr details li{margin:3px 0}.pr details .o{display:block;color:#8a978f;font-size:11.5px}
@media(max-width:760px){.card{grid-template-columns:minmax(0,1fr);grid-template-areas:'info' 'pr' 'diy';grid-template-rows:auto}.card>.diy{margin:0 16px 16px}.card .pr{border-left:0;border-top:1px solid var(--line)}}
.more{display:block;margin:6px auto 30px;border:0;background:var(--card);box-shadow:var(--clay);border-radius:14px;padding:10px 22px;font-weight:700;cursor:pointer}
.empty{background:var(--card);border-radius:22px;box-shadow:var(--clay);padding:24px;text-align:center;color:var(--sub)}
footer{color:var(--sub);font-size:12px;padding:10px 0 40px}
</style></head><body>
<header><div class="wrap"><a class="logo" href="list.html">티고다</a><span class="tag">패키지 비교 · 알파</span><a class="calc" href="./">원가 계산기</a></div></header>
<section class="hero"><div class="wrap">
  <p class="ey">국내 여행사 골프 패키지 한눈에 비교</p>
  <h1>골프 패키지, <span class="hl">현지에서 내는 돈까지 더한 총액</span>으로 비교하세요</h1>
  <form class="search" id="sf">
    <div class="f fc"><label for="q-c">국가</label><select id="q-c"></select></div>
    <div class="f"><label for="q-m">출발월</label><select id="q-m"></select></div>
    <div class="f"><label for="q-n">일정</label><select id="q-n"><option value="">전체</option><option value="2">2박</option><option value="3">3박</option><option value="4">4박</option><option value="5">5박 이상</option></select></div>
    <button class="go" type="submit">패키지 검색</button>
  </form>
  <div class="stats" id="stats"></div>
</div></section>
<div class="wrap" id="land">
  <section class="blk"><span class="eb">추천 패키지</span><h2 class="sech">현지 비용까지 더해도 저렴한 편인 상품</h2><p class="lead">캐디피·카트비 같은 현지 비용 금액을 상품 설명에서 확인한 상품 중, 같은 국가·같은 일정 상품보다 1인 총액이 낮은 상품만 골랐어요.</p><div class="recs" id="recs"></div></section>
  <section class="urlbox" aria-labelledby="u-h"><span class="eb">여기 없는 상품</span><h2 class="sech" id="u-h">패키지 링크를 넣으면 직접 예약 원가를 계산해 드려요</h2>
    <form id="uf" action="./" method="get"><input name="url" type="url" required placeholder="여행사 패키지 상품 주소 붙여넣기" autocomplete="off"><button type="submit">원가 계산</button></form>
    <p class="ex">항공(최근 검색가)과 골프(티고다에서 모은 캐디·카트 포함 1인 가격)를 같은 일정으로 계산하고, 호텔은 직접 넣을 수 있어요. 네이버 스마트스토어 등 일부 사이트는 링크 대신 상품 설명을 붙여 넣어 주세요.</p></section>
  <div class="how"><div><b>1. 국가·출발월 고르기</b><p>여러 여행사 골프 패키지를 한 화면에 모아 보여드려요.</p></div><div><b>2. 현지 비용까지 1인 총액</b><p>상품가에 빠진 캐디피·카트비·캐디팁을 상품 설명에서 읽어 원화로 더해요. 못 읽은 건 '미확인'으로 표시해요.</p></div><div><b>3. 같은 조건끼리 비교</b><p>같은 국가·같은 일정 상품끼리 총액 순위를 보여드리고, 직접 예약하면 얼마인지도 계산해 드려요.</p></div></div>
</div>
<div class="wrap" id="res" hidden>
  <div class="rhead"><h2 id="rh"></h2><span class="sub" id="rs"></span><select id="sort" aria-label="정렬"><option value="tot">1인 총액 낮은 순</option><option value="p">상품가 낮은 순</option><option value="pn">1박당 총액 낮은 순</option></select></div>
  <p class="note" id="rnote"></p>
  <div class="chips" id="schips" role="group" aria-label="여행사"></div>
  <div id="list"></div><button class="more" id="more" hidden>더 보기</button>
</div>
<footer><div class="wrap" id="foot"></div></footer>
<script>
const D=${DATA};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const W=n=>n.toLocaleString('ko-KR')+'원';
$('q-c').innerHTML=D.countries.map(c=>'<option value="'+esc(c)+'">'+esc(c)+' ('+D.counts[c]+')</option>').join('');
// 출발월: 이번 달부터 6개월. 여행사 목록에는 상품별 출발일이 아직 없어서 고른 달은 원가 계산기로만 넘겨요(아래 안내).
const now=new Date(Date.now()+9*3600e3);const ms=[];for(let i=0;i<6;i++){const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i,1));ms.push(d.toISOString().slice(0,7))}
$('q-m').innerHTML=ms.map((m,i)=>'<option value="'+m+'"'+(i===1?' selected':'')+'>'+m.slice(0,4)+'년 '+(+m.slice(5))+'월</option>').join('');
$('stats').innerHTML='<span>여행사 <b>'+D.sellers.length+'곳</b></span><span>패키지 <b>'+D.items.length+'개</b></span><span>현지 비용까지 총액 확인 <b>'+D.items.filter(x=>x.st==='ok').length+'개</b></span>';
$('foot').textContent=D.kst+' 기준 '+D.sellers.join(' · ')+' 상품 목록. 가격은 각 여행사 목록의 1인 최저 출발가예요(유류할증료·세금은 대부분 포함, 일부 상품은 불포함). 출발일·인원에 따라 달라지니 예약 전 상품 페이지에서 꼭 확인하세요.';
const calcUrl=x=>'./?url='+encodeURIComponent(x.u)+'&c='+encodeURIComponent(x.c)+'&t='+encodeURIComponent(x.t)+($('q-m').value?'&m='+$('q-m').value:'');
const sched=x=>(x.n?x.n+'박'+(x.d?' '+x.d+'일':''):'')+(x.r?' · '+x.r+'라운드':'');
// 추천 패키지
$('recs').innerHTML=D.rec.length?D.rec.map(i=>{const x=D.items[i];return '<button class="rec" data-i="'+i+'"><span class="cc">'+esc(x.c)+'</span><b>'+esc(x.t)+'</b><small>'+esc(x.s)+' · '+esc(sched(x))+'</small><span class="rp"><strong>'+W(x.tot)+'</strong><em>같은 '+x.n+'박 '+x.of+'개 중 '+(x.rank===1?'가장 저렴':x.rank+'번째')+'</em><small>최저 출발가 + 현지 비용</small></span></button>'}).join(''):'<p class="lead">아직 추천할 만큼 총액이 확인된 상품이 없어요.</p>';
document.querySelectorAll('.rec').forEach(b=>b.onclick=()=>{const x=D.items[+b.dataset.i];go({c:x.c,n:x.n>=5?'5':String(x.n||''),m:$('q-m').value,focus:+b.dataset.i})});
// 검색
let Q={},shown=20;
function go(q,push=true){Q=q;$('q-c').value=q.c;$('q-n').value=q.n||'';if(q.m)$('q-m').value=q.m;Q.seller='';shown=20;
  if(push)history.pushState(q,'','?'+new URLSearchParams({c:q.c,m:q.m||'',n:q.n||''}));
  $('land').hidden=true;$('res').hidden=false;render();window.scrollTo(0,q.focus!=null?0:$('res').offsetTop-8)}
$('sf').onsubmit=e=>{e.preventDefault();go({c:$('q-c').value,m:$('q-m').value,n:$('q-n').value})};
$('sort').onchange=()=>{shown=20;render()};
$('more').onclick=()=>{shown+=20;render()};
window.onpopstate=e=>{if(e.state&&e.state.c)go(e.state,false);else{$('land').hidden=false;$('res').hidden=true}};
const nOk=n=>x=>!n||(n==='5'?x.n>=5:x.n===+n);
// 고른 출발월의 가격: 출발월별 가격을 주는 여행사(한진관광)는 그 달 최저가, 아닌 곳은 목록의 최저 출발가(출발월 미확인).
function eff(x){const mp=x.mo&&Q.m?x.mo[Q.m]:null;const p=mp||x.p;return {...x,p,mon:!!mp,tot:(x.st==='ok'||x.st==='partial')?Math.round((p+x.lk)/1000)*1000:null}}
function card(x){
  const meta=[sched(x),x.st==='ok'||x.st==='partial'?'현지 비용 포함 총액':null].filter(Boolean);
  const mm=+String(Q.m).slice(5);let rows='<div class="row"><span>'+(x.mon?'상품가 ('+mm+'월 출발 최저가)':'상품가 (최저 출발가'+(x.mo||!Q.m?'':', 출발월 미확인')+')')+'</span><span>'+W(x.p)+'</span></div>',tot='',rk='';
  const kinds=x.kinds.join('·');
  if(x.st==='ok'){rows+='<div class="row"><span>현지 지불 ('+esc(kinds)+')</span><span>+'+W(x.lk)+'</span></div>';tot='<div class="tot"><span>1인 총액</span><b>약 '+W(x.tot)+'</b></div>'}
  else if(x.st==='partial'){rows+='<div class="row"><span>현지 지불 ('+esc(kinds)+')</span><span>+'+W(x.lk)+'</span></div><div class="row u"><span>'+esc(x.unk.join('·'))+'</span><span>금액 미확인</span></div>';tot='<div class="tot"><span>1인 총액</span><b>약 '+W(x.tot)+' 이상</b></div>'}
  else if(x.st==='perRound'){rows+='<div class="row"><span>현지 지불 ('+esc(kinds)+')</span><span>'+(x.per18?'18홀마다 +'+W(x.per18):'금액 확인')+'</span></div>';tot='<div class="tot u"><span>1인 총액</span><b>라운드 수 미확인</b></div>'}
  else if(x.st==='none'){rows+='<div class="row u"><span>현지 지불</span><span>설명에서 못 찾음</span></div>';tot='<div class="tot u"><span>1인 총액</span><b>현지 비용 확인 필요</b></div>'}
  else{rows+='<div class="row u"><span>현지 지불</span><span>미확인</span></div>';tot='<div class="tot u"><span>1인 총액</span><b>현지 비용 미확인</b></div>'}
  if(x.rk)rk='<div class="rk'+(x.rk>x.of/2?' hi':'')+'">같은 '+x.n+'박 상품 중 총액 확인된 '+x.of+'개 가운데 '+(x.rk===1?'가장 저렴':x.rk===x.of?'가장 비쌈':x.rk>x.of/2?'비싼 쪽 ('+x.rk+'번째)':x.rk+'번째로 저렴')+'</div>';
  const det=x.det.length?'<details><summary>현지 비용 계산 보기</summary><ul>'+x.det.map(s=>{const[a,b]=s.split('|');return '<li>'+esc(a)+'<span class="o">상품 설명 원문: '+esc(b)+'</span></li>'}).join('')+'</ul>환율은 티고다 가격표와 같은 값이에요.</details>':'';
  // 직접 예약 참고(항공+골프). 호텔·차량·식사는 빼고 계산했으니 '원가'나 '마진'이라고 하지 않아요.
  let diy='<div class="diy">항공+골프를 직접 예약하면 얼마인지는 \\'직접 예약하면 얼마?\\'에서 계산해요. 호텔 가격은 아직 자동으로 못 넣어요.</div>';
  const y=x.dy&&Q.m?x.dy[Q.m]:null;
  if(y){const dd=s=>(+s.slice(5,7))+'/'+(+s.slice(8));const sum=y.air?y.air+y.golf:null;
    let rest='';if(sum&&x.st==='ok'){const w=x.tot-sum;rest='<div class="row rs"><span>패키지 총액에서 빼면</span><span>'+(w>=0?W(w):'-'+W(-w))+'</span></div><p class="o">'+(w>=0?'이 금액이 호텔 '+x.n+'박·차량·식사 등 나머지 몫이에요. 같은 호텔 가격과 비교해 보세요.'+(y.named?'':' 골프는 상품 골프장이 아니라 지역 추정이라 실제와 차이가 날 수 있어요.'):'항공+골프만으로 패키지 총액보다 비싸요.')+'</p>'}
    else if(sum)rest='<p class="o">현지 비용 금액을 다 못 읽어서 패키지와 같은 기준으로 빼 보지 않았어요.</p>';
    diy='<div class="diy"><b>직접 예약하면 (호텔 빼고, '+dd(y.dep)+'~'+dd(y.ret)+' 기준)</b><div class="row"><span>항공 왕복 '+(y.air?(y.direct?'직항':'경유 포함')+' 최근 검색가':'')+'</span><span>'+(y.air?W(y.air):'가격 없음')+'</span></div><div class="row"><span>골프 '+x.r+'회 ('+(y.named?'상품 골프장 '+y.nGolf+'곳':'<b class="est">지역 추정</b> 이 지역 골프장 '+y.nGolf+'곳')+' 중간값, 캐디·카트 포함)</span><span>'+W(y.golf)+'</span></div>'+(sum?'<div class="row sm"><span>항공+골프</span><span>'+W(sum)+'</span></div>':'')+rest+'</div>'}
  else if(x.dy)diy='<div class="diy">'+(+String(Q.m).slice(5))+'월은 골프 가격을 아직 못 모아 직접 예약 비교를 못 했어요. 다른 달을 골라 보세요.</div>';
  return '<article class="card"><div class="info"><span class="sel">'+esc(x.s)+'</span><h3>'+esc(x.t)+'</h3><div class="meta">'+meta.map(m=>'<span>'+esc(m)+'</span>').join('')+'</div><div class="links"><a class="pv" href="'+esc(x.u)+'" target="_blank" rel="noopener noreferrer">상품 보기</a><a class="cl" href="'+esc(calcUrl(x))+'">직접 예약하면 얼마?</a></div></div><div class="pr">'+rows+tot+rk+det+'</div>'+diy+'</article>'}
function render(){
  const all=D.items.filter(x=>x.c===Q.c&&nOk(Q.n)(x));
  // 출발월별 가격이 있는 상품 중 그 달 출발이 없는 상품은 빼요.
  const base=all.filter(x=>!(x.mo&&Q.m&&!x.mo[Q.m])).map(eff),gone=all.length-base.length;
  const grp={};for(const x of base)if(x.st==='ok'&&x.n)(grp[x.n]||=[]).push(x);
  for(const g of Object.values(grp)){if(g.length<3)continue;g.sort((a,z)=>a.tot-z.tot);g.forEach((x,i)=>{x.rk=i+1;x.of=g.length})}
  const ss=[...new Set(base.map(x=>x.s))];
  $('schips').innerHTML=['<button class="chip" data-s="" aria-pressed="'+(!Q.seller)+'">전체 '+base.length+'</button>'].concat(ss.map(s=>'<button class="chip" data-s="'+esc(s)+'" aria-pressed="'+(Q.seller===s)+'">'+esc(s)+' '+base.filter(x=>x.s===s).length+'</button>')).join('');
  document.querySelectorAll('#schips .chip').forEach(b=>b.onclick=()=>{Q.seller=b.dataset.s;shown=20;render()});
  let L=base.filter(x=>!Q.seller||x.s===Q.seller);
  const so=$('sort').value,key=x=>so==='p'?x.p:so==='pn'?(x.tot??9e9)/(x.n||1):(x.tot??9e9);
  L.sort((a,z)=>key(a)-key(z)||a.p-z.p);
  if(Q.focus!=null){const ft=D.items[Q.focus].u;const f=L.find(x=>x.u===ft);if(f)L=[f].concat(L.filter(x=>x!==f));Q.focus=null}
  const m=$('q-m').value;
  $('rh').textContent=Q.c+(Q.n?' · '+(Q.n==='5'?'5박 이상':Q.n+'박'):'')+' 골프 패키지';
  $('rs').textContent=L.length+'개 · 여행사 '+ss.length+'곳';
  const nm=base.filter(x=>x.mon).length;$('rnote').innerHTML='<b>'+(+m.slice(5))+'월 출발</b> 기준이에요. '+(nm?'한진관광 '+nm+'개는 '+(+m.slice(5))+'월 출발 최저가'+(gone?'(그 달 출발이 없는 '+gone+'개는 뺐어요)':'')+', 나머지 여행사는 출발월별 가격을 아직 못 받아 <b>목록의 최저 출발가</b>로 보여드려요.':'이 국가는 출발월별 가격을 아직 못 받아 <b>목록의 최저 출발가</b>로 보여드려요.')+' 현지 비용을 못 읽은 상품은 총액 순서에서 뒤로 가요.';
  $('list').innerHTML=L.length?L.slice(0,shown).map(card).join(''):'<div class="empty">조건에 맞는 패키지가 없어요. 일정을 \\'전체\\'로 바꿔 보세요.</div>';
  $('more').hidden=L.length<=shown}
const P=new URLSearchParams(location.search);if(P.get('c')&&D.counts[P.get('c')])go({c:P.get('c'),m:P.get('m')||'',n:P.get('n')||''},false);
</script></body></html>`;
writeFileSync(`${out}/list.html`, html);
console.log('패키지 모아보기 화면', items.length, '개 · 총액 확인', nOk, '· 순위 표시', items.filter((x) => x.rank).length, '· 추천', rec.length);
