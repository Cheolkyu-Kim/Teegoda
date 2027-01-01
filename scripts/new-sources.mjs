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

// 베이골프(baygolf.vn) 이달 요금표. 표 안내: '18홀 티타임 기준, 그린피·캐디·카트(2인 1대) 포함'.
// 표의 '추가금(Surcharge)'은 어떤 경우에 붙는지 적혀 있지 않고, 해외 골프장은 '해외 예약 수수료·송금 수수료 별도'라고 적혀 있어요.
// 결제 때 더 붙을 수 있는 금액을 모르므로 그런 가격은 fu(수수료 금액 모름)로 두어 옵션에만 보이고 최저가 비교에서는 빠집니다.
// h: { CNAME, seaArea, vnArea, gkArea }
const ascii = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const BY_NAME = [[/Sky Lake.*\(S[âa]n Lake\)/i, 'Sky Lake Golf Resort - Lake Course'], [/Sky Lake.*\(S[âa]n Sky\)/i, 'Sky Lake Golf Resort - Sky Course']];
export function baygolfCard(r, h) {
  const country = h.CNAME[r.country] || r.country, place = ascii([r.address, r.region, r.courseNameFull].filter(Boolean).join(', '));
  const area = r.country === 'VN' ? h.gkArea(place) : r.country === 'TH' ? h.seaArea({ location: place, courseName: r.courseName }) : `${country} > ${country}`;
  let name = (BY_NAME.find(([re]) => re.test(r.courseNameFull || '')) || [])[1] || r.courseName;
  if (r.course && /Laguna National/i.test(name)) name = `Laguna National Golf & Country Club - ${r.course === 'MASTER' ? 'Masters' : 'Classic'} Course`;
  const cur = r.cur === 'VND' ? `${Math.round(r.surcharge / 1000) * 1000}`.replace(/\B(?=(\d{3})+$)/g, ',') + '동' : '';
  return {
    key: `sea-by-${r.courseId}${r.course ? `-${r.course.toLowerCase()}` : ''}`, loc: place,
    base: { country: r.country, name, nameEn: name, area, ...(r.lat > 0 ? { lat: r.lat, lng: r.lng } : {}), ...(r.imageUrl ? { image: r.imageUrl } : {}) },
    offer: {
      site: '베이골프', time: r.teeFrom && r.teeTo ? `${r.teeFrom}~${r.teeTo}` : r.teeFrom || null, price: r.price, cur: r.cur, url: r.reserveUrl,
      tot: r.price, xc: 0, ci: 1, ki: 1, cart: 1, fu: 1, ...(r.minPlayers ? { pmin: r.minPlayers } : {}),
      note: [
        r.rate === 'korean' ? '한국인 요금' : r.rate === 'inbound' ? '외국인 요금' : null, `${Number(String(r.priceMonth).slice(5))}월 요금표 기준 · 예약 요청 후 확정`,
        !r.teeFrom && r.teeTo ? `${r.teeTo} 이전 티오프` : null, r.surcharge > 0 ? `추가금 ${cur} 안내가 있음(조건은 예약 때 확인)` : null, r.intlFee ? '해외 예약·송금 수수료 별도' : null, r.meal ? '식사 포함' : null,
      ].filter(Boolean).join(' · '),
    },
  };
}

const dong = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',') + '동';
const span = (r) => (r.teeFrom && r.teeTo ? `${r.teeFrom}~${r.teeTo}` : r.teeFrom || null);

// 플라이트골프(flightgolf.com.vn) 이달 요금표. 화면 안내: '18홀 티타임, 그린피·캐디·카트 1/2 포함'.
// 캐디 별도라고 적힌 곳(붕따우 파라다이스)과 금액이 바우처에 따라 달라지는 곳(호이아나)은 옵션에만 둡니다.
const FG_PLACE = { tp_hcm: 'Ho Chi Minh', vinpearlcourse: '', flccourse: '' };
export function flightgolfCard(r, h) {
  const region = FG_PLACE[r.region] ?? String(r.region || '').replace(/_/g, ' ');
  const place = ascii(`${region || r.courseName}${/sam son/i.test(ascii(r.courseName)) ? ', Thanh Hoa' : ''}, Vietnam`);
  const sub = /Legend Valley/i.test(r.courseName) ? r.course : null; // 정식 이름 표가 한 이름으로 둔 골프장은 코스를 안내 글에 적어요
  const name = r.course && !sub ? `${r.courseName} - ${r.course}` : r.courseName;
  return {
    key: `sea-fg-${r.courseId}${r.course && !sub ? `-${r.course.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}`, loc: place,
    base: { country: r.country, name, nameEn: name, area: h.gkArea(place) },
    offer: {
      site: '플라이트골프', time: span(r), price: r.price, cur: r.cur, url: r.reserveUrl, ki: 1, cart: 1,
      ...(r.caddie ? { tot: r.price, xc: 0, ci: 1 } : {}), ...(r.voucher ? { fu: 1 } : {}), ...(r.minPlayers ? { pmin: r.minPlayers } : {}),
      note: [
        sub, r.rate === 'korean' ? '한국인 요금' : r.rate === 'inbound' ? '외국인 요금' : null, `${Number(String(r.priceMonth).slice(5))}월 요금표 기준 · 예약 요청 후 확정`,
        !r.teeFrom && r.teeTo ? `${r.teeTo} 이전 티오프` : null, r.caddie ? null : '캐디피 별도', r.voucher ? '바우처에 따라 금액이 달라짐' : null,
        r.leadDays ? `${r.leadDays}일 전까지 예약` : null, r.oddCartFee > 0 ? `카트를 혼자 타면 ${dong(r.oddCartFee)} 추가` : null,
      ].filter(Boolean).join(' · '),
    },
  };
}

// 티타임스 베트남(teetimes.vn). 포함 항목에 적힌 것만 포함. 카드로 내면 2% 수수료가 붙는다고 안내되어 있어 booking-fees.json 의 비율로 더합니다.
// fee: (합계) → { tot, sf, sfr }
export function teetimesvnCard(r, h, fee) {
  const place = ascii(`${r.region || r.courseName}, Vietnam`), ok = r.caddie && r.cart;
  return {
    key: `sea-tv-${r.courseId}`, loc: place,
    base: { country: r.country, name: r.courseName, nameEn: r.courseName, area: h.gkArea(place) },
    offer: {
      site: '티타임스 베트남', time: span(r), price: r.price, cur: r.cur, url: r.reserveUrl, ...(r.caddie ? { ci: 1 } : {}), ...(r.cart ? { ki: 1, cart: 1 } : {}),
      ...(ok ? { xc: 0, ...fee(r.price) } : {}),
      note: ['희망 시간 요청 후 확정', !r.teeFrom && r.teeTo ? `${r.teeTo} 이전 티오프` : null, r.meal ? '식사 포함' : null, ok ? null : '캐디·카트 포함 여부 미확인'].filter(Boolean).join(' · '),
    },
  };
}

// 골프부킹비엣남(golf-booking.vn). 외국인 상품이 따로 있으면 그것만, 없으면 국적 구분 없는 요금입니다. 포함 항목은 예약 화면의 'Green Fee & Caddie Fee & 1/2 Buggy'.
export function gbvietnamCard(r, h) {
  const place = ascii(`${r.courseName}, ${r.address || ''}, Vietnam`), ok = r.caddie && r.cart;
  return {
    key: `sea-gv-${r.courseId}`, loc: place,
    base: { country: r.country, name: r.courseName, nameEn: r.courseName, area: h.gkArea(ascii(r.address || r.courseName)), ...(r.imageUrl ? { image: r.imageUrl } : {}) },
    offer: {
      site: '골프부킹비엣남', time: span(r), price: r.price, cur: r.cur, url: r.reserveUrl, ...(r.caddie ? { ci: 1 } : {}), ...(r.cart ? { ki: 1, cart: 1 } : {}),
      ...(ok ? { tot: r.price, xc: 0 } : {}),
      note: [r.rate === 'inbound' ? '외국인 요금' : null, '예약 요청 후 확정', ok ? null : '캐디·카트 포함 여부 미확인'].filter(Boolean).join(' · '),
    },
  };
}

// 요금표만 공개하고 예약 요청 뒤에 확정하는 예약처는 지난 요금이 남아 있을 수 있어요. 같은 날 같은 골프장의 다른 예약처 최저가보다
// 훨씬 낮으면(비교할 곳이 둘 이상이면 70% 미만, 하나면 60% 미만) 옵션에는 두고 최저가 비교에서 뺍니다(fu + lq).
const BY_REQUEST = new Set(['고골프', '베이골프', '플라이트골프', '티타임스 베트남', '골프부킹비엣남']);
export function markDoubtful(courses, krw) {
  let n = 0;
  for (const c of courses) {
    const won = (o) => (o.tot > 0 && krw?.[o.cur] && !o.guest && !o.fu && !o.lh && o.price > 0 ? o.tot * krw[o.cur] : 0), low = new Map();
    for (const o of c.offers || []) { const w = won(o); if (w && !BY_REQUEST.has(o.site)) low.set(o.site, Math.min(w, low.get(o.site) ?? Infinity)); }
    if (!low.size) continue;
    const line = Math.min(...low.values()) * (low.size > 1 ? 0.7 : 0.6);
    for (const o of c.offers) if (BY_REQUEST.has(o.site)) { const w = won(o); if (w && w < line) { o.fu = 1; o.lq = 1; n++; } }
  }
  return n;
}
