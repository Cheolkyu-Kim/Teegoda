// 패키지 상세의 '불포함' 사항에서 현지에서 따로 내는 골프 비용(캐디피·카트비·캐디팁·미팅/샌딩비)을 읽어요.
// 읽은 금액만 쓰고 추측하지 않아요. 금액·통화·단위(18홀당·1회)를 못 읽으면 그 줄은 버리고, 불포함 사항 자체를 못 찾으면 '미확인'이에요.
const CUR = [[/\$|US\$|USD|달러|불(?![포가])/i, 'USD'], [/바트|밧|THB|฿/i, 'THB'], [/위안|위엔|元|CNY|RMB/i, 'CNY'], [/페소|PHP|₱/i, 'PHP'], [/동(?!안|일|행|반)|VND|₫/i, 'VND'], [/엔(?!진)|JPY|¥|円/i, 'JPY'], [/링깃|MYR|RM(?=\s*\d)/i, 'MYR'], [/대만달러|NT\$|TWD/i, 'TWD'], [/원/, 'KRW']];
// 인원에 따라 달라지는 금액('4인 진행 시 1인 $50, 3인 시 $70')은 합계에 넣지 않고 '인원별로 다름'으로 남겨요.
const BYGROUP = /\d\s*인\s*(~\s*\d\s*인\s*)?(이상|미만|이하)?\s*(출발|진행|일\s*경우|시)|\d\s*인\s*,\s*\d\s*인/;
const KIND = [[/캐디\s*팁|캐디팁/, 'tip'], [/캐디\s*(피|비|fee)/i, 'caddie'], [/카트\s*(피|비|fee)|전동\s*카트|카트\s*\(/i, 'cart'], [/미팅|샌딩|송영|픽업/, 'transfer']];
// 선택·추가·혼자 이용할 때만 내는 돈은 기본 비용이 아니라서 뺍니다.
const OPTIONAL = /그린피|추가(?!\s*경비\s*$)|9\s*홀|싱글|1인\s*(1)?카트\s*(이용|사용)?\s*시|추가\s*(시|라운드|라운딩|홀)|이용\s*시|선택|옵션|희망|원하시|별도\s*문의|미만\s*시|야간|연장|업그레이드|컨슈머블/;

export function notIncludedSection(text) {
  const t = String(text || '');
  // '가이드불포함' 같은 상품 꼬리표가 아니라 '불포함 사항' 제목을 찾아요.
  let i = t.search(/불\s*포\s*함\s*(사항|내역|내용)/);
  if (i < 0) { const m = t.match(/(^|\n)[ \t■●\[]*(불\s*포\s*함|미\s*포\s*함|현지\s*(지불|경비)|별도\s*경비)[ \t\]]*(:|\n)/); if (m) i = m.index; }
  if (i < 0) return null;
  const rest = t.slice(i, i + 2500);
  const end = rest.slice(10).search(/\n\s*(선택\s*관광|쇼핑|예약\s*(시|안내|유의)|취소|여행\s*일정|상세\s*일정|일정표|유의\s*사항|참고\s*사항|호텔\s*정보|여권|특별\s*약관)/);
  return end > 0 ? rest.slice(0, end + 10) : rest.slice(0, 1500);
}

const amountOf = (s) => {
  // '300~400바트'처럼 범위면 높은 쪽(덜 싸게 보이게)을 써요.
  const m = s.match(/(?:(\$|US\$|USD|RM|NT\$|₱|฿|¥)\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s*[~\-]\s*(\d{1,3}(?:,\d{3})+|\d+))?\s*(바트|밧|THB|달러|불|USD|위안|위엔|元|CNY|RMB|페소|PHP|동|VND|엔|JPY|円|링깃|MYR|대만달러|TWD|원)?/i);
  if (!m) return null;
  const sym = m[1] || ''; const unit = m[4] || '';
  if (!sym && !unit) return null;
  let cur = null; for (const [re, c] of CUR) if (re.test(sym + unit)) { cur = c; break; }
  if (!cur) return null;
  const n = Math.max(+m[2].replace(/,/g, ''), m[3] ? +m[3].replace(/,/g, '') : 0);
  return n > 0 ? { n, cur } : null;
};

// 반환: null(불포함 사항 못 찾음 = 미확인) 또는 { fees: [{kind, n, cur, per: 'round'|'trip', holes, line}], section }
// 불포함 표에 없고 상세 설명에만 '캐디피 : 300~400바트/18홀/1인'처럼 적힌 경우를 위해, 화면 전체에서 '비용 이름 + 금액 + 1인 + 18/27홀'이 다 있는 줄만 더 찾아요.
const STRICT = (l) => KIND.some(([re]) => re.test(l)) && /(1\s*인|\/\s*인|인당)/.test(l) && /(18|27)\s*(홀|H)/i.test(l) && !/포함(?!\s*사항)/.test(l.replace(/불\s*포\s*함|미\s*포\s*함/g, ''));
export function parseLocalFees(text) {
  const sec0 = notIncludedSection(text);
  const extra = String(text || '').split('\n').map((l) => l.trim()).filter((l) => l.length < 160 && STRICT(l) && amountOf(l.replace(/\d+\s*홀|\d+\s*인/g, ' ')));
  if (!sec0 && !extra.length) return null;
  const sec = (sec0 || '') + '\n' + extra.join('\n');
  const fees = []; const unpriced = new Set();
  const lines = [];
  for (let l of sec.split(/\n|(?<=\))\s*[■●○·▶-]\s*|\s+[■●○▶]\s*/)) {
    // '단, 4인 미만 시 …' 같은 조건 문구는 떼고, '캐디피(…400바트) & 캐디팁(…400바트)'처럼 한 줄에 두 비용이면 나눠요.
    l = l.replace(/\s*단\s*,.*$/, '').trim();
    const parts = l.split(/\s*[&＆]\s*|\s*,\s*(?=캐디|카트|미팅|샌딩)/);
    if (parts.length > 1 && parts.every((x) => amountOf(x.replace(/\d+\s*홀|\d+\s*인/g, ' ')))) lines.push(...parts); else lines.push(l);
  }
  for (let line of lines) {
    line = line.trim(); if (line.length < 4 || line.length > 160) continue;
    if (OPTIONAL.test(line)) continue;
    // '(… 카트피 포함)'처럼 포함된 것을 설명하는 줄은 빼요('캐디팁 불포함 ($20…)'은 남겨요).
    if (/포함/.test(line.replace(/불\s*포\s*함|미\s*포\s*함/g, '')) && !/불\s*포\s*함|미\s*포\s*함/.test(line)) continue;
    const kinds = KIND.filter(([re]) => re.test(line)).map(([, k]) => k);
    if (!kinds.length) continue;
    if (BYGROUP.test(line) && !/^[^\d]*(1\s*인|인당)/.test(line.replace(/\(.*$/, ''))) { kinds.forEach((k) => unpriced.add(k)); continue; }
    const a = amountOf(line.replace(/\d+\s*홀|\d+\s*인|\d+\s*카트|\d+\s*캐디|18H|27H/gi, ' '));
    if (!a) { if (!/포함(?!\s*사항)/.test(line.replace(/불\s*포\s*함/g, ''))) kinds.forEach((k) => unpriced.add(k)); continue; }
    const holes = +((line.match(/(\d{2})\s*(?:홀|H\b)/i) || [])[1] || 0);
    // 미팅·샌딩비는 여행 1번, 나머지는 라운드(18·27홀)마다. 라운드 단위가 안 적힌 캐디·카트 비용은 18홀당으로 봐요(현지 관행) — 화면에 '18홀당'으로 적어요.
    const per = kinds.includes('transfer') && !kinds.some((k) => k !== 'transfer') ? 'trip' : 'round';
    // '2인 1캐디'·'2인1카트'처럼 나눠 내는 말이 있어도, 금액에 '/인·1인' 표시가 없으면 1인 금액인지 알 수 없어 버려요.
    if (per === 'round' && !/(1\s*인|\/\s*인|인당|per\s*person|pp|1명)/i.test(line) && !/캐디\s*팁|캐디팁/.test(line)) { kinds.forEach((k) => unpriced.add(k)); continue; }
    fees.push({ kind: kinds.join('+'), n: a.n, cur: a.cur, per, holes: holes === 27 || holes === 36 ? holes : 18, line: line.slice(0, 120) });
  }
  // 같은 종류가 두 번 나오면(요약·상세 중복) 처음 것만.
  const seen = new Set();
  const out = fees.filter((f) => (seen.has(f.kind) ? false : seen.add(f.kind)));
  const priced = new Set(out.flatMap((f) => f.kind.split('+')));
  return { fees: out, unpriced: [...unpriced].filter((k) => !priced.has(k)), section: sec.slice(0, 600), fromSection: !!sec0 };
}

// 라운드 수: 상품명·상세에서 '18홀*3회', '54홀', '3회 라운드'를 읽어요. 못 읽으면 null.
export function roundsOf(title, text = '') {
  const s = title + '\n' + String(text).slice(0, 4000);
  let m = s.match(/(18|27|36)\s*홀\s*[*xX×]\s*(\d)\s*(?:회|R)?/); if (m) return { rounds: +m[2], holes: +m[1] };
  m = s.match(/(\d)\s*회\s*(?:라운드|라운딩)/) || s.match(/(?:라운드|라운딩)\s*(\d)\s*회/); if (m) return { rounds: +m[1], holes: 18 };
  // '54홀'은 라운드 합계일 때만: '골프 리조트(108홀)'처럼 골프장 크기를 말하는 괄호 속 숫자는 쓰지 않아요.
  // 괄호 속이어도 '3색 라운드 (54홀)'처럼 라운드 말 뒤면 라운드 합계로 봐요. '리조트(108홀)'·'골프장(36홀)'은 크기라서 빼요.
  for (const mm of title.matchAll(/(\(?)\s*(\d{2})\s*홀(?!\s*(규모|리조트|코스))/g)) {
    const n = +mm[2], before = title.slice(Math.max(0, mm.index - 8), mm.index);
    if (n % 18 || n < 36 || n > 90 || /\d$/.test(before)) continue;
    if (mm[1] && !/(라운드|라운딩|색|회)\s*$/.test(before)) continue;
    if (mm[1] && /(리조트|골프장|클럽|C\.?C|G\.?C|컨트리)\s*$/i.test(before)) continue;
    if (/리조트\s*$/.test(before)) continue;
    // '1일 36홀'·'매일 36홀'은 하루에 치는 홀 수라 라운드 합계가 아니에요(2027-01-01 아유타야 다색 골프: 2회로 잘못 셌음). 골프 날 수를 모르면 비워 둬요.
    if (/(1\s*일|하루|매일|일일|1\s*day)\s*\/?\s*$/i.test(before)) continue;
    return { rounds: n / 18, holes: 18 };
  }
  // 일차별 일정표가 있으면 날마다 적힌 홀 수를 더해요('2일차 … 36홀 라운딩' × 3일 = 18홀 6회). 같은 일차가 두 번 나오면 처음 것만.
  const days = new Map();
  const parts = String(text).split(/(?=(?:^|\n|\s)\d{1,2}\s*일차)/);
  for (const p of parts) { const d = p.match(/^\s*(\d{1,2})\s*일차/); if (!d || days.has(+d[1])) continue; const body = p.slice(0, 600);
    const hs = [...body.matchAll(/(18|27|36|45|54)\s*홀\s*(?:라운드|라운딩|ROUND|플레이)/gi)].map((m) => +m[1]); days.set(+d[1], hs.length ? Math.max(...hs) : 0); }
  const tot = [...days.values()].reduce((a, b) => a + b, 0);
  if (days.size >= 2 && tot >= 18 && tot % 18 === 0) return { rounds: tot / 18, holes: 18, from: 'days' };
  return null;
}

// 원화 합계. fx: 사이트 일자 파일의 fx(krw[통화] = 1단위의 원화).
export function localTotal(p, r, fx = {}) {
  if (!p) return { state: 'unknown' };
  const rate = (c) => (c === 'KRW' ? 1 : fx.krw?.[c] || null);
  if (!p.fees.length && !(p.unpriced || []).length) return { state: 'none' };
  let sum = 0; const parts = [];
  for (const f of p.fees) {
    const k = rate(f.cur); if (!k) return { state: 'unknown', why: f.cur + ' 환율 없음' };
    let times = 1;
    if (f.per === 'round') { if (!r) { const pr = p.fees.filter((x) => x.per === 'round').reduce((a, x) => (a == null || !rate(x.cur) ? null : a + x.n * rate(x.cur) * (18 / x.holes)), 0); return { state: 'perRound', fees: p.fees, per18: pr == null ? null : Math.round(pr / 1000) * 1000 }; } times = r.rounds * (r.holes / f.holes); if (!Number.isInteger(times)) times = r.rounds; }
    const krw = f.n * k * times; sum += krw; parts.push({ ...f, times, krw: Math.round(krw) });
  }
  // 금액이 안 적힌 비용(예: '캐디팁 별도')이 있으면 아는 만큼만 더하고 '일부 미확인'이에요.
  return { state: (p.unpriced || []).length ? 'partial' : 'ok', krw: Math.round(sum / 1000) * 1000, parts, unpriced: p.unpriced || [] };
}
