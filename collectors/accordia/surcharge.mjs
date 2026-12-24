// 아코디아 2인·3인 할증(2B·3B割増) 읽기. fetch.mjs 와 테스트가 같이 씁니다.
// PC 목록 부분의 플랜별 '追加料金'(2B割増有り / 3B割増有り / 割増無し). 금액은 여기 없고 플랜 상세 화면에만 있어요.
export function parseExtraFlags(html) {
  const out = {};
  for (const blk of html.split('name="planId" value="').slice(1)) {
    const pid = blk.match(/^(\d+)/)?.[1];
    if (!pid || out[pid]) continue;
    const d = blk.match(/追加料金<\/div>\s*<div class="m-info__desc">([\s\S]*?)<\/div>/);
    if (!d) continue;
    const t = d[1].normalize('NFKC');
    out[pid] = { b2: /2B割増有/.test(t), b3: /3B割増有/.test(t) };
  }
  return out;
}

// 플랜 상세(/settingCourseAndTime/?gid&pid&date, 로그인 없이 열림)의 '割増料金(税込)': 2B：平日2,200円 <input name="totalPrice2b" value="2200"> …
export function parseSurcharge(html) {
  const v = (k) => { const m = html.match(new RegExp(`value="(\\d+)"\\s+name="${k}"|name="${k}"\\s+value="(\\d+)"`)); return m ? Number(m[1] ?? m[2]) : null; };
  const i = html.indexOf('割増料金');
  if (i < 0) return null;
  return { f2: v('totalPrice2b'), f3: v('totalPrice3b') };
}

// 같은 플랜의 할증은 요일 구분(평일·토·일)마다 같아요. 공휴일·연말연시는 날짜마다 따로 읽습니다.
const JP_HOLI = new Set(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-11', '2027-02-11', '2027-02-23', '2027-03-22', '2027-04-29', '2027-05-03', '2027-05-04', '2027-05-05', '2027-07-19', '2027-08-11', '2027-09-20', '2027-09-23', '2027-10-11', '2027-11-03', '2027-11-23']);
export function dayKind(date) {
  if (JP_HOLI.has(date)) return date;
  const w = new Date(`${date}T00:00:00Z`).getUTCDay();
  return w === 6 ? 'sat' : w === 0 ? 'sun' : 'wd';
}

