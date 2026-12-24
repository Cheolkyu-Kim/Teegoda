// 패키지 원가계산기 페이지(/calc/): 골프 패키지 상품 링크(또는 상품 설명·상세 이미지)를 넣으면
// "티고다로 직접 예약하면 1인 얼마"를 상품가와 나란히 보여줍니다. 계산 규칙은 prototype/calc/engine.mjs.
// 빌드 때 calc/index.html, calc/engine.mjs, calc/fees.json, calc/prices.json(해외 골프장 날짜별 최저가 요약)을 씁니다.
import { writeFile, mkdir, copyFile } from 'node:fs/promises';
import { buildCalcIndex } from '../prototype/calc/engine.mjs';

const CSS = `.card{background:#fff;border:1px solid #e1e7e2;border-radius:14px;padding:16px 18px;margin:0 0 16px}
.card h2{margin:0 0 10px;font-size:18px}label{display:block;font-size:14px;color:#3d4d43;margin:8px 0 4px;font-weight:600}
input[type=url],input[type=text],input[type=number],input[type=date],textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid #cfd8d2;border-radius:10px;background:#fff}
textarea{min-height:120px}.row{display:flex;gap:10px;flex-wrap:wrap}.row>div{flex:1 1 140px}
button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:11px 16px;background:#0f6b3e;color:#fff;cursor:pointer}button.sub{background:#e9f1ec;color:#0b5631}
.msg{font-size:14px;margin:8px 0 0;color:#5a6b60}.msg.warn{color:#b45309}.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.chips label{display:inline-flex;gap:6px;align-items:center;margin:0;font-weight:500;background:#f1f5f2;border-radius:999px;padding:5px 10px;font-size:14px}
.tier{border-top:1px solid #eef2ef;padding-top:10px;margin-top:10px}.big{font-size:22px;font-weight:900}.gap{color:#b42318}.gap.neg{color:#0f6b3e}
.lk a{margin-right:10px;font-size:14px}.res table{font-size:14px;margin:0 0 6px}.res th,.res td{padding:8px 8px}.res td:first-child{min-width:84px;word-break:keep-all}@media(max-width:480px){.res table{font-size:13px}.res th,.res td{padding:7px 5px}}.res td.n{white-space:nowrap}.wrap{overflow-x:auto}td small{display:block}.res h3{margin:18px 0 8px;font-size:17px}ul.chk{padding-left:18px;margin:6px 0}`;

export function calcBody(site) {
  return `<p class="bc"><a href="${site}">티고다</a> › 패키지 원가계산기</p>
<h1>골프 패키지 원가계산기</h1>
<p class="alt">패키지 상품 링크를 넣으면, 같은 일정을 직접 예약했을 때 1인 얼마인지 상품가와 나란히 보여드려요.</p>
<div class="card"><h2>1. 상품 넣기</h2>
<label for="u">패키지 상품 링크</label><div class="row"><div style="flex:4 1 260px"><input id="u" type="url" placeholder="https://..." inputmode="url"></div><div style="flex:0 0 auto"><button id="go">원가 계산</button></div></div>
<p class="msg" id="umsg"></p>
<details id="alt"><summary class="msg">링크로 못 읽는 상품이면: 상품 설명 붙여넣기 · 상세 이미지 올리기</summary>
<label for="tx">상품 설명 (일정·골프장·호텔·포함 내역·가격 부분을 복사해 붙여넣기)</label><textarea id="tx"></textarea>
<label for="im">상세 이미지 (파일을 고르거나 캡처 이미지를 Ctrl+V 로 붙여넣으면 글자를 읽어 위 칸에 채워요. 이미지는 이 기기 안에서만 읽고 어디에도 보내지 않아요)</label><input id="im" type="file" accept="image/*" multiple>
<p class="msg" id="ocr"></p><button class="sub" id="go2">이 내용으로 계산</button></details>
</div>
<div class="card" id="edit" hidden><h2>2. 읽은 내용 확인</h2><p class="msg">틀린 값은 고쳐 주세요. 고치면 바로 다시 계산해요.</p><div id="form"></div></div>
<div class="card res" id="out" hidden><h2>3. 직접 예약하면</h2><div id="result"></div></div>
<p class="note">골프는 티고다가 매일 모으는 예약 사이트 가격(캐디·카트 포함 1인, 캐디팁 별도)이에요. 항공·호텔은 아직 자동 조회가 안 돼서 링크에서 확인한 금액을 넣어 주세요. 차이는 송영·수하물·가이드처럼 패키지에만 들어 있는 항목을 포함한 금액이라, 그대로 여행사 수익은 아니에요.</p>
<style>${CSS}</style>
<script type="module">
import * as E from './engine.mjs';
const $=(s)=>document.querySelector(s), won=(n)=>n==null?'-':Math.round(n).toLocaleString('ko-KR')+'원',nn=(n)=>n==null?'-':Math.round(n).toLocaleString('ko-KR');
const esc=(s='')=>String(s).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const PKG=window.TG_PKG_API||'https://live.teegoda.com/pkg';
const FLT=window.TG_FLIGHT_API||PKG.replace(/\\/pkg$/,'/flight');
let IDX=null,FEES=null,CAT=null,S=null;
async function load(){if(IDX)return;[IDX,FEES]=await Promise.all([fetch('./prices.json').then(r=>r.json()),fetch('./fees.json').then(r=>r.json())]);CAT=E.catalogOf(IDX)}
const REASON={'no-fetch':'이 사이트(네이버 스마트스토어 등)는 자동으로 읽지 않아요. 상품 설명을 붙여넣거나 상세 이미지를 올려 주세요.',robots:'이 사이트는 자동 읽기를 허용하지 않아요(robots.txt). 상품 설명을 붙여넣거나 상세 이미지를 올려 주세요.',blocked:'이 사이트가 자동 읽기를 막았어요. 상품 설명을 붙여넣거나 상세 이미지를 올려 주세요.','bad-url':'링크 주소를 확인해 주세요.','not-html':'상품 페이지 링크가 아니에요.'};
$('#go').onclick=async()=>{const u=$('#u').value.trim();if(!u)return;$('#umsg').textContent='상품 페이지를 읽는 중…';$('#umsg').className='msg';
  try{await load();const r=await fetch(PKG+'?url='+encodeURIComponent(u)).then(x=>x.json());
    if(!r.ok){$('#umsg').textContent=REASON[r.reason]||'페이지를 읽지 못했어요. 상품 설명을 붙여넣거나 상세 이미지를 올려 주세요.';$('#umsg').className='msg warn';$('#alt').open=true;return}
    const text=(r.title?r.title+'\\n':'')+r.text;start(text,u);
    if(r.short||!S.courses.length){$('#umsg').textContent='상품 설명이 대부분 이미지라 글자로 읽은 내용이 적어요. 상세 이미지를 올리면 더 정확해요.';$('#umsg').className='msg warn';$('#alt').open=true}else $('#umsg').textContent=''}
  catch(e){$('#umsg').textContent='페이지를 읽지 못했어요. 상품 설명을 붙여넣거나 상세 이미지를 올려 주세요.';$('#umsg').className='msg warn';$('#alt').open=true}};
// 패키지 모아보기(list.html)에서 '원가 계산'으로 들어오면 그 상품 주소를 바로 읽어요.
{const qu=new URLSearchParams(location.search).get('url');if(qu){$('#u').value=qu;setTimeout(()=>$('#go').click(),0)}}
$('#go2').onclick=async()=>{await load();start($('#tx').value,$('#u').value.trim())};
$('#im').onchange=(ev)=>ocr([...ev.target.files]);
// 캡처한 이미지를 그대로 Ctrl+V 해도 읽어요.
document.addEventListener('paste',(ev)=>{const fs=[...(ev.clipboardData?.items||[])].filter(i=>i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);if(fs.length){ev.preventDefault();$('#alt').open=true;ocr(fs)}});
// 글자 읽기 엔진(한국어 모델 하나, 약 5MB)은 페이지를 열면 바로 뒤에서 미리 불러 둬요. 이미지를 넣을 때 기다리지 않게요.
// window.TG_OCR_BASE 가 있으면 엔진·언어 파일을 그 폴더에서 받아요(바깥 접속이 막힌 미리보기용).
let OCRW=null,pct='';
const OB=()=>window.TG_OCR_BASE?new URL(window.TG_OCR_BASE,location.href).href:'';
function engine(){if(OCRW)return OCRW;OCRW=(async()=>{
  if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=OB()?OB()+'tesseract.min.js':'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const B=OB(),logger=(m)=>{if(m.progress!=null)pct=\`\${m.status==='recognizing text'?'읽는 중':'엔진 준비 중'} \${Math.round(m.progress*100)}%\`;if(busy)$('#ocr').textContent=pre+pct};
  return Tesseract.createWorker('kor',1,{logger,...(B?{workerPath:B+'worker.min.js',corePath:B,langPath:B.replace(/\\/$/,''),workerBlobURL:false}:{})})})();
  OCRW.catch(()=>{OCRW=null});return OCRW}
let busy=false,pre='';
setTimeout(()=>engine().catch(()=>{}),1500);
// 한국어 모델은 골프장 이름 뒤 'CC'를 '00'으로 읽곤 해요. 한글 바로 뒤의 00·0C·C0 는 CC 로 고쳐요.
const fixOcr=(t)=>t.replace(/([가-힣])\s*(?:00|0C|C0|cc|CO|OC)(?![0-9A-Za-z])/g,'$1CC');
async function ocr(fs){if(!fs.length)return;busy=true;pre='';$('#ocr').textContent='글자 읽기 엔진 준비 중…';
  let w;try{w=await engine()}catch(e){busy=false;$('#ocr').textContent='글자 읽기 엔진을 불러오지 못했어요. 상품 설명을 복사해 붙여넣어 주세요.';return}
  let all='';for(const [i,f] of fs.entries()){pre=fs.length>1?\`이미지 \${i+1}/\${fs.length} · \`:'';$('#ocr').textContent=pre+'읽는 중…';const r=await w.recognize(f);all+=fixOcr(r.data.text)+'\\n'}
  busy=false;$('#tx').value=($('#tx').value+'\\n'+all).trim();$('#ocr').textContent='다 읽었어요. 틀린 글자는 고친 뒤 계산해 주세요.'}

function start(text,url){const cg=new URLSearchParams(location.search).get('c');const p=E.parsePackage(text,CAT,undefined,{countries:(cg&&E.GROUP_CODES[cg])||null,hint:new URLSearchParams(location.search).get('t')||''});const today=new Date().toISOString().slice(0,10);
  // 출발일 기본값: 상품에 적힌 출발일을 쓰되, 오늘·내일처럼 막바지 날짜는 항공이 비싸 비교가 틀어져요. 3일 뒤부터의 첫 출발일을 먼저 골라요.
  const soon=E.addDays(today,3);const mq=(new URLSearchParams(location.search).get('m')||'').match(/^\\d{4}-\\d{2}$/)?.[0];
  // 패키지 모아보기에서 출발월을 골라 왔으면(m=YYYY-MM) 그 달의 첫 출발일, 없으면 그 달 15일(3일 뒤보다 빠르면 3일 뒤)로 계산해요.
  const inM=mq&&(p.dates.find(d=>d.startsWith(mq)&&d>=soon)||(mq+'-15'>=soon?mq+'-15':(soon.startsWith(mq)?soon:null)));
  const dep=inM||p.dates.find(d=>d>=soon)||p.dates.find(d=>d>=today)||IDX.dates[Math.min(7,IDX.dates.length-1)];
  const tiers=p.tiers.length?p.tiers:[{label:'이 상품',price:p.datePrices?.[dep]||p.prices[0]||null,courses:p.courses.map(c=>c.id)}];
  S={url,p,dep,nights:p.nights||3,rounds:p.rounds||Math.min(3,p.nights||3),group:4,flight:null,room:null,bag:null,courses:p.courses,tiers:tiers.map(t=>({...t,on:new Set(t.courses)}))};
  form();calc()}

const chip=(i,t)=>(c)=>\`<label><input type="checkbox" data-tc="\${i}" value="\${esc(c.id)}" \${t.on.has(c.id)?'checked':''}>\${esc(c.name)}</label>\`;
function form(){const p=S.p,region=p.region,ap=FEES.airports[region]||'';
  const area=p.courses[0]?.area||'';const pool=CAT.filter(c=>area&&c.area===area);
  const ret=E.addDays(S.dep,S.nights+1);
  const gf=ap?\`https://www.google.com/travel/flights?q=\${encodeURIComponent(\`Flights from ICN to \${ap} on \${S.dep} through \${ret}\`)}&hl=ko&curr=KRW\`:'';
  const sk=ap?\`https://www.skyscanner.co.kr/transport/flights/icn/\${ap.toLowerCase()}/\${S.dep.replace(/-/g,'').slice(2)}/\${ret.replace(/-/g,'').slice(2)}/\`:'';
  const out=E.addDays(S.dep,S.nights);
  const hl=(h)=>\`<a target="_blank" rel="noopener" href="https://www.google.com/travel/search?q=\${encodeURIComponent(h)}&qs=&hl=ko&curr=KRW&ts=&checkin=\${S.dep}&checkout=\${out}">구글 호텔</a><a target="_blank" rel="noopener" href="https://www.agoda.com/ko-kr/search?q=\${encodeURIComponent(h)}&checkIn=\${S.dep}&checkOut=\${out}&rooms=1&adults=2">아고다</a>\`;
  $('#form').innerHTML=\`<div class="row"><div><label>출발일</label><input type="date" id="f-dep" value="\${S.dep}"></div><div><label>박 수</label><input type="number" id="f-n" min="1" max="14" value="\${S.nights}"></div><div><label>라운드 수 (18홀)</label><input type="number" id="f-r" min="1" max="10" value="\${S.rounds}"></div><div><label>일행 인원 (차량 나눔)</label><input type="number" id="f-g" min="1" max="12" value="\${S.group}"></div></div>
  <p class="msg">찾은 지역: <b>\${esc(area||'모름')}</b>\${p.flights.length?' · 항공편 '+esc(p.flights.join(', ')):''}\${p.hotels.length?' · 호텔 '+esc(p.hotels.join(', ')):''}</p>
  \${p.unmatched?.length?\`<p class="msg warn">티고다 가격표에서 못 찾은 골프장: <b>\${esc(p.unmatched.join(', '))}</b>. 아래 '다른 골프장 더하기'에서 같은 곳을 고르거나, 이 골프장은 빼고 계산해요.</p>\`:''}
  \${S.tiers.map((t,i)=>\`<div class="tier"><div class="row"><div><label>등급</label><input type="text" data-tl="\${i}" value="\${esc(t.label)}"></div><div><label>상품가 (1인)</label><input type="number" data-tp="\${i}" value="\${t.price||''}"></div></div><label>고를 수 있는 골프장</label><div class="chips">\${pool.filter(c=>t.on.has(c.id)).map(chip(i,t)).join('')}</div><details><summary class="msg">다른 골프장 더하기</summary><div class="chips">\${pool.filter(c=>!t.on.has(c.id)).map(chip(i,t)).join('')}</div></details></div>\`).join('')}
  <div class="row"><div><label>항공 1인 왕복 (원)</label><input type="number" id="f-fl" placeholder="링크에서 확인한 금액" value="\${S.flight??''}"><div class="msg" id="fl-info">\${flInfo()}</div><div class="lk">\${gf?\`<a target="_blank" rel="noopener" href="\${gf}">구글 플라이트</a><a target="_blank" rel="noopener" href="\${sk}">스카이스캐너</a>\`:''}</div></div>
  <div><label>호텔 1박 객실 요금 (2인 1실, 원)</label><input type="number" id="f-ho" placeholder="링크에서 확인한 금액" value="\${S.room??''}"><div class="lk">\${p.hotels.slice(0,3).map(h=>\`<div><small>\${esc(h)}</small> \${hl(h)}</div>\`).join('')}</div></div>
  <div><label>위탁 수하물·골프백 1인 왕복 (원)</label><input type="number" id="f-bg" placeholder="\${p.includes.baggage?'패키지 포함 · 항공사 요금 입력':'필요하면 입력'}" value="\${S.bag??''}"></div></div>\`;
  const v=(id)=>{const x=$(id).value;return x===''?null:+x};
  $('#form').oninput=(ev)=>{const t=ev.target;
    if(t.dataset.tl)S.tiers[+t.dataset.tl].label=t.value;else if(t.dataset.tp)S.tiers[+t.dataset.tp].price=t.value===''?null:+t.value;
    else if(t.dataset.tc){const s=S.tiers[+t.dataset.tc].on;t.checked?s.add(t.value):s.delete(t.value)}
    else{S.dep=$('#f-dep').value||S.dep;if(t.id==='f-dep'&&S.p.datePrices?.[S.dep]&&S.tiers.length===1){S.tiers[0].price=S.p.datePrices[S.dep]}S.nights=v('#f-n')||S.nights;S.rounds=v('#f-r')||S.rounds;S.group=v('#f-g')||S.group;if(t.id==='f-fl'){S.flUser=$('#f-fl').value!=='';if(!S.flUser)S.flKey=null;$('#fl-info').innerHTML=flInfo()}S.flight=v('#f-fl');S.room=v('#f-ho');S.bag=v('#f-bg');if(t.id==='f-dep'||t.id==='f-n'){form()}}
    calc()};
  $('#edit').hidden=false;autoFlight(ap,ret)}

// 항공 참고가: 직항 우선 '최근 검색가'(아비아세일즈)를 가는 편 + 오는 편으로 채워요. 사용자가 직접 고친 값은 덮어쓰지 않아요.
function flInfo(){const f=S.fl;if(!f)return'';if(f.loading)return'항공 최근 검색가 찾는 중…';if(!f.ok)return'이 날짜는 최근 검색가가 없어요. 아래 링크에서 확인해 입력해 주세요.';
  const lg=(x,n)=>\`\${n} \${nn(x.price)}원 (\${esc(x.flight)}\${x.direct?' 직항':' 경유'})\`;
  return \`\${lg(f.out,'가는 편')} + \${lg(f.back,'오는 편')}<br><small>최근 며칠 안에 검색된 가격(아비아세일즈)이라 실제 가격과 10% 안팎 차이 날 수 있어요.\${S.flUser?' 직접 넣은 금액으로 계산 중이에요.':''}</small>\`}
async function autoFlight(ap,ret){if(!ap)return;const k=[ap,S.dep,ret].join('|');if(S.flKey===k)return;S.flKey=k;
  if(S.flUser)return;S.fl={loading:true};S.flight=null;const el=$('#fl-info');if(el)el.innerHTML=flInfo();if($('#f-fl'))$('#f-fl').value='';calc();
  let r;try{r=await fetch(\`\${FLT}?to=\${ap}&dep=\${S.dep}&ret=\${ret}\`).then(x=>x.json())}catch(e){r={ok:false}}
  if(S.flKey!==k||S.flUser)return;S.fl=r;if(r.ok&&r.total>0){S.flight=r.total;if($('#f-fl'))$('#f-fl').value=r.total}
  if($('#fl-info'))$('#fl-info').innerHTML=flInfo();calc()}

function calc(){const p=S.p;const plays=E.playDatesOf(S.dep,S.rounds,S.nights);
  const hotel=S.room==null?null:Math.round(S.room*S.nights/2);
  const tr=E.transferCost(FEES,p.country,p.region,S.rounds,S.group);
  const needBag=p.includes.baggage!==false;
  let h='';
  for(const t of S.tiers){const cs=CAT.filter(c=>t.on.has(c.id));if(!cs.length)continue;
    const rows=E.golfTable({courses:cs,playDates:plays,index:IDX});const g=E.golfScenarios(rows);
    const col=(golf)=>E.totalOf({항공:S.flight,호텔:hotel,골프:golf,차량:tr?.perPerson??null,...(needBag?{수하물:S.bag}:{})});
    const T=[col(g.min),col(g.mid),col(g.max)];
    const gapC=(x)=>t.price&&!x.missing.length?\`<span class="gap \${t.price-x.sum<0?'neg':''}">\${t.price-x.sum>=0?'+':''}\${won(t.price-x.sum)}</span>\`:'-';
    h+=\`<h3>\${esc(t.label)}\${t.price?' · 상품가 '+won(t.price):''}</h3><div class="wrap"><table><thead><tr><th>1인 기준 (원)</th><th class="n">가장 싼 곳</th><th class="n">중간</th><th class="n">가장 비싼 곳</th></tr></thead><tbody>
    <tr><td>항공 왕복\${S.fl?.ok&&!S.flUser?'<small>최근 검색가</small>':''}</td>\${[0,1,2].map(()=>\`<td class="n">\${S.flight==null?'<small>입력 필요</small>':nn(S.flight)}</td>\`).join('')}</tr>
    <tr><td>호텔 \${S.nights}박 (2인 1실)</td>\${[0,1,2].map(()=>\`<td class="n">\${hotel==null?'<small>입력 필요</small>':nn(hotel)}</td>\`).join('')}</tr>
    <tr><td>골프 \${plays.length}회<small>캐디·카트 포함</small></td><td class="n">\${nn(g.min)}</td><td class="n">\${nn(g.mid)}</td><td class="n">\${nn(g.max)}</td></tr>
    <tr><td>차량 (\${S.group}명 나눔)</td>\${[0,1,2].map(()=>\`<td class="n">\${tr?nn(tr.perPerson):'<small>지역 평균값 없음</small>'}</td>\`).join('')}</tr>
    \${needBag?\`<tr><td>위탁 수하물·골프백</td>\${[0,1,2].map(()=>\`<td class="n">\${S.bag==null?'<small>입력 필요</small>':nn(S.bag)}</td>\`).join('')}</tr>\`:''}
    <tr class="best"><td><b>직접 예약 합계</b></td>\${T.map(x=>\`<td class="n"><b>\${nn(x.sum)}</b>\${x.missing.length?\`<small>\${esc(x.missing.join('·'))} 빠짐</small>\`:''}</td>\`).join('')}</tr>
    \${t.price?\`<tr><td>상품가 − 직접 예약</td>\${T.map(x=>\`<td class="n">\${gapC(x)}</td>\`).join('')}</tr>\`:''}
    </tbody></table></div>
    <p class="msg">가장 싼 곳: \${esc([...new Set(g.picks.min)].join(', '))} · 가장 비싼 곳: \${esc([...new Set(g.picks.max)].join(', '))}\${g.missing?\` · 가격 없는 날 \${g.missing}일\`:''}</p>
    <details><summary class="msg">골프장별 날짜 가격 보기</summary><div class="wrap"><table><thead><tr><th>골프장</th>\${rows.map(r=>\`<th class="n">\${r.date.slice(5).replace('-','/')}</th>\`).join('')}</tr></thead><tbody>\${cs.map(c=>\`<tr><td>\${esc(c.name)}</td>\${rows.map(r=>{const x=r.cells.find(y=>y.id===c.id)?.best;return \`<td class="n">\${x?won(x.krw)+\`<small>\${esc(x.site)}\${x.date!==r.date?' · '+x.date.slice(5).replace('-','/')+' 가격':''}</small>\`:'-'}</td>\`}).join('')}</tr>\`).join('')}</tbody></table></div></details>\`}
  if(!h)h='<p class="msg warn">상품에서 티고다 가격표에 있는 골프장을 찾지 못했어요. 위 ‘다른 골프장 더하기’에서 골프장을 골라 주세요. 지역도 못 찾았다면 골프장 이름이 들어간 부분을 붙여넣어 주세요.</p>';
  const inc=p.includes,pk=[];
  if(inc.transfer)pk.push('공항·골프장 송영 (위 차량은 티고다 지역 평균값'+(tr?.airportMissing?', 공항 송영 값 없음':'')+')');
  if(inc.breakfast)pk.push('호텔 조식 (넣은 호텔 요금이 조식 포함인지 확인)');
  if(inc.baggage)pk.push('위탁 수하물·골프백');if(inc.guide)pk.push('가이드·인솔');if(inc.lunch)pk.push('점심');
  pk.push('한국어 응대·현지 문제 처리');
  h+=\`<h3>패키지에 들어 있는 것</h3><ul class="chk">\${pk.map(x=>\`<li>\${esc(x)}</li>\`).join('')}</ul>\${inc.caddieTip===false?'<p class="msg">캐디팁은 패키지도 별도라 양쪽 모두 넣지 않았어요.</p>':''}
  \${tr?\`<p class="msg">차량 값: \${tr.items.map(i=>esc(i.label)+' '+won(i.krw)+(i.from?'부터':'')).join(' · ')} (차량 1대, \${S.group}명이 나눔)</p>\`:''}
  <p class="msg">골프 가격 기준: \${esc(IDX.dates[0])}~\${esc(IDX.dates[IDX.dates.length-1])} 수집분. 그보다 먼 날짜는 같은 요일의 가장 가까운 날 가격을 쓰고 표에 날짜를 적어요.</p>\`;
  $('#result').innerHTML=h;$('#out').hidden=false}
</script>`;
}

export async function buildCalcPage(days, outDir, site, page) {
  await mkdir(`${outDir}/calc`, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);
  const use = days.filter((d) => d.date >= today);
  await writeFile(`${outDir}/calc/prices.json`, JSON.stringify(buildCalcIndex(use.length ? use : days)));
  await copyFile(new URL('../prototype/calc/engine.mjs', import.meta.url), `${outDir}/calc/engine.mjs`);
  await copyFile(new URL('../prototype/calc/fees.json', import.meta.url), `${outDir}/calc/fees.json`);
  await writeFile(`${outDir}/calc/index.html`, page({ site, path: 'calc/', title: '골프 패키지 원가계산기 | 티고다', desc: '골프 패키지 상품 링크를 넣으면 같은 일정을 직접 예약했을 때 1인 비용(골프·차량·항공·호텔)을 상품가와 나란히 보여드려요.', body: calcBody(site) }));
}
