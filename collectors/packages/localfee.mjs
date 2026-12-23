// 패키지 상세의 '불포함' 사항에서 현지에서 따로 내는 골프 비용(캐디피·카트비·캐디팁·미팅/샌딩비)을 읽어요.
// 읽은 금액만 쓰고 추측하지 않아요. 금액·통화·단위(18홀당·1회)를 못 읽으면 그 줄은 버리고, 불포함 사항 자체를 못 찾으면 '미확인'이에요.
const CUR = [[/\$|US\$|USD|달러|불(?![포가])/i, 'USD'], [/바트|밧|THB|฿/i, 'THB'], [/위안|위엔|元|CNY|RMB/i, 'CNY'], [/페소|PHP|₱/i, 'PHP'], [/동(?!안|일|행|반)|VND|₫/i, 'VND'], [/엔(?!진)|JPY|¥|円/i, 'JPY'], [/링깃|MYR|RM(?=\s*\d)/i, 'MYR'], [/대만달러|NT\$|TWD/i, 'TWD'], [/원/, 'KRW']];
const KIND = [[/캐디\s*팁|캐디팁/, 'tip'], [/캐디\s*(피|비|fee)/i, 'caddie'], [/카트\s*(피|비|fee)|전동\s*카트|카트\s*\(/i, 'cart'], [/미팅|샌딩|송영|픽업/, 'transfer']];
// 선택·추가·혼자 이용할 때만 내는 돈은 기본 비용이 아니라서 뺍니다.
const OPTIONAL = /싱글|1인\s*(1)?카트\s*(이용|사용)?\s*시|추가\s*(시|라운드|라운딩|홀)|이용\s*시|선택|옵션|희망|원하시|별도\s*문의|미만\s*시|야간|연장|업그레이드|컨슈머블/;

export function notIncludedSection(text) {
  const t = String(text || '');
  // '가이드불포함' 같은 상품 꼬리표가 아니라 '불포함 사항' 제목을 찾아요.
  let i = t.search(/불\s*포\s*함\s*(사항|내역|내용)/);
  if (i < 0) { const m = t.match(/(^|\n)[ \t■●]*불\s*포\s*함[ \t]*(:|\n)/); if (m) i = m.index; }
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
export function parseLocalFees(text) {
  const sec = notIncludedSection(text);
  if (!sec) return null;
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
    const kinds = KIND.filter(([re]) => re.test(line)).map(([, k]) => k);
    if (!kinds.length) continue;
    const a = amountOf(line.replace(/\d+\s*홀|\d+\s*인|\d+\s*카트|\d+\s*캐디|18H|27H/gi, ' '));
    if (!a) { if (!/포함(?!\s*사항)/.test(line.replace(/불\s*포\s*함/g, ''))) kinds.forEach((k) => unpriced.add(k)); continue; }
    const holes = +((line.match(/(\d{2})\s*(?:홀|H\b)/i) || [])[1] || 0);
    // 미팅·샌딩비는 여행 1번, 나머지는 라운드(18·27홀)마다. 라운드 단위가 안 적힌 캐디·카트 비용은 18홀당으로 봐요(현지 관행) — 화면에 '18홀당'으로 적어요.
    const per = kinds.includes('transfer') && !kinds.some((k) => k !== 'transfer') ? 'trip' : 'round';
    // '2인 1캐디'·'2인1카트'처럼 나눠 내는 말이 있어도, 금액에 '/인·1인' 표시가 없으면 1인 금액인지 알 수 없어 버려요.
    if (per === 'round' && !/(1\s*인|\/\s*인|인당|per\s*person|pp|1명)/i.test(line) && !/캐디\s*팁|캐디팁/.test(line)) continue;
    fees.push({ kind: kinds.join('+'), n: a.n, cur: a.cur, per, holes: holes === 27 || holes === 36 ? holes : 18, line: line.slice(0, 120) });
  }
  // 같은 종류가 두 번 나오면(요약·상세 중복) 처음 것만.
  const seen = new Set();
  const out = fees.filter((f) => (seen.has(f.kind) ? false : seen.add(f.kind)));
  const priced = new Set(out.flatMap((f) => f.kind.split('+')));
  return { fees: out, unpriced: [...unpriced].filter((k) => !priced.has(k)), section: sec.slice(0, 600) };
}

// 라운드 수: 상품명·상세에서 '18홀*3회', '54홀', '3회 라운드'를 읽어요. 못 읽으면 null.
export function roundsOf(title, text = '') {
  const s = title + '\n' + String(text).slice(0, 4000);
  let m = s.match(/(18|27|36)\s*홀\s*[*xX×]\s*(\d)\s*(?:회|R)?/); if (m) return { rounds: +m[2], holes: +m[1] };
  m = s.match(/(\d)\s*회\s*(?:라운드|라운딩)/) || s.match(/(?:라운드|라운딩)\s*(\d)\s*회/); if (m) return { rounds: +m[1], holes: 18 };
  m = title.match(/(\d{2,3})\s*홀/); if (m && +m[1] % 18 === 0 && +m[1] >= 36 && +m[1] <= 126) return { rounds: +m[1] / 18, holes: 18 };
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
    if (f.per === 'round') { if (!r) return { state: 'perRound', fees: p.fees }; times = r.rounds * (r.holes / f.holes); if (!Number.isInteger(times)) times = r.rounds; }
    const krw = f.n * k * times; sum += krw; parts.push({ ...f, times, krw: Math.round(krw) });
  }
  // 금액이 안 적힌 비용(예: '캐디팁 별도')이 있으면 아는 만큼만 더하고 '일부 미확인'이에요.
  return { state: (p.unpriced || []).length ? 'partial' : 'ok', krw: Math.round(sum / 1000) * 1000, parts, unpriced: p.unpriced || [] };
}
