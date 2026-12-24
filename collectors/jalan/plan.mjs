// 자란골프 플랜 화면에서 인원 할증(割増料金)과 예약할 수 있는 날짜를 읽습니다. fetch.mjs 와 테스트가 같이 씁니다.
export function parseJalanPlan(html) {
  const b = html.replace(/\s+/g, ' ');
  const one = (k) => {
    const m = b.match(new RegExp(`${k}割増 :</td> <td class="price-table_info _surchargePrice"> ([^<]+?) </td>`));
    if (!m) return undefined;
    const t = m[1].normalize('NFKC');
    if (/受付不可/.test(t)) return 'no';
    if (/割増なし|なし/.test(t)) return 0;
    const n = Number((t.match(/\+?([\d,]+)円/) || [])[1]?.replace(/,/g, ''));
    return n > 0 ? n : null;
  };
  const ymd = [...new Set([...b.matchAll(/\/reserve\/start\/\?clubId=\d+&(?:amp;)?detailId=\d+&(?:amp;)?ymd=(\d{8})/g)].map((m) => m[1]))].sort();
  return { s2: one('2B'), s3: one('3B'), ymd };
}
