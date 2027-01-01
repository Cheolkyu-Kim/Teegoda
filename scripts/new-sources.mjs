// 2027-01 에 새로 연결한 예약처의 원본 한 줄 → 골프장 카드(base)와 가격(offer). build-prototype-data.mjs 가 씁니다.
// 포함 항목은 예약처 화면에 적힌 것만 포함으로 두고, 적혀 있지 않으면 합계(tot)를 만들지 않아요(최저가 비교에서 빠지고 옵션에만 남음).

// 고골프 지역 이름 → 우리 지역. 태국은 seaArea 가 주소 글자로 나눕니다.
const GG_AREA = {
  Jakarta: '자카르타', Tangerang: '자카르타', Depok: '자카르타', Karawang: '자카르타', Bekasi: '자카르타', Bogor: '보고르', Bandung: '반둥', Surabaya: '수라바야',
  Bali: '발리', Batam: '바탐', Bintan: '빈탄', Belitung: '벨리퉁', Selangor: '슬랑오르', Johor: '조호르', Singapore: '싱가포르',
};
const CUR = { THB: '฿', MYR: 'RM', SGD: 'S$', IDR: 'Rp' };
const money = (v, cur) => `${CUR[cur] || ''}${Math.round(v).toLocaleString('en-US')}`;

// h: { CNAME, seaArea }
export function gogolfCard(r, h) {
  const reg = String(r.region || '').replace(/Nakhonrachasrima/i, 'Nakhon Ratchasima');
  const country = h.CNAME[r.country] || r.country;
  const area = r.country === 'TH' ? h.seaArea({ location: reg, courseName: r.courseName }) : `${country} > ${GG_AREA[reg] || reg || '기타 지역'}`;
  const cart = { ki: 1, cart: 1 };
  // incl: 'Caddy fee is included' 문구, yes: 예약 화면에 캐디 'Yes' 로 고정되고 합계가 그대로 → 포함. req: 캐디피가 따로 적힌 필수 캐디 → 더합니다.
  const fee = r.caddieFee > 0 ? r.caddieFee : 0;
  const inc = r.caddie === 'incl' || r.caddie === 'yes' ? { tot: r.price, xc: 0, ci: 1, ...cart }
    : r.caddie === 'req' && fee ? { tot: Math.round((r.price + fee) * 100) / 100, xc: fee, ...cart }
    : r.caddie === 'opt' ? { tot: r.price, xc: 0, co: 1, ...cart }
    : r.caddie === 'none' ? { tot: r.price, xc: 0, ...cart }
    : cart;
  const note = [
    r.teeFrom && r.teeTo ? `${r.teeFrom}~${r.teeTo} 중 희망 시간 요청` : '희망 시간 요청', '24시간 안에 확정',
    r.caddie === 'req' && fee ? `캐디피 ${money(fee, r.cur)}` : r.caddie === 'opt' ? `캐디 선택${fee ? ` ${money(fee, r.cur)}` : ''}` : r.caddie === 'none' ? '캐디 없음' : r.caddie === 'unknown' ? '캐디피 포함 여부 미확인' : null,
    r.oddCartFee > 0 ? `홀수 인원은 카트비 ${money(r.oddCartFee, r.cur)} 추가` : null,
  ].filter(Boolean).join(' · ');
  return {
    key: `sea-gg-${r.courseId}`, loc: `${reg}, ${country}`,
    base: { country: r.country, name: r.courseName, nameEn: r.courseName, area, ...(r.imageUrl ? { image: r.imageUrl } : {}) },
    offer: {
      site: '고골프', time: r.teeFrom && r.teeTo && r.teeFrom !== r.teeTo ? `${r.teeFrom}~${r.teeTo}` : r.teeFrom || null, price: r.price, cur: r.cur, url: r.reserveUrl, ...inc,
      ...(r.holes === 9 ? { lh: 9, layout: '9홀' } : {}), ...(r.guestOnly ? { guest: 1 } : {}),
      ...(r.minPlayers ? { pmin: r.minPlayers } : {}), ...(r.maxPlayers ? { pmax: r.maxPlayers } : {}), note,
    },
  };
}
