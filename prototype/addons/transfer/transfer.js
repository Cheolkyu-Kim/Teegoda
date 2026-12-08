/* 티고다 골프장 차량(대절) 애드온 — 시안
 *
 * 붙이기: 페이지에 아래 한 줄을 넣고, 버튼을 놓을 자리에서
 *   TeegodaTransfer.button({...}) 으로 버튼 HTML을 받거나 TeegodaTransfer.open({...}) 을 호출.
 *     <script src="addons/transfer/transfer.js" defer></script>
 * 떼기: 위 script 한 줄과 버튼 호출부를 지우고 addons/transfer 폴더를 삭제. 다른 코드는 이 파일에 의존하지 않음.
 *
 * 스타일은 모두 .tgx- 접두사, 전역은 window.TeegodaTransfer 하나뿐.
 * RATES 의 가격은 공개 판매가(2026-12-02 확인)를 참고한 "샘플 예상가"이며 실제 계약 원가가 아님.
 */
(function () {
  'use strict';
  if (window.TeegodaTransfer) return;

  // ---- 샘플 요금표 (차량 1대, 왕복, 유류비·톨비 포함, KRW) ----
  // 구역: 숙소~골프장 편도 거리. A ≤40km, B ≤75km, C ≤110km
  const RATES = {
    TH: {
      label: '태국',
      zones: [{ id: 'A', max: 40 }, { id: 'B', max: 75 }, { id: 'C', max: 110 }],
      cars: [
        { id: 'sedan', name: '승용차', model: '도요타 알티스·캠리급', pax: 3, bags: 2, price: { A: 78600, B: 87800, C: 92400 } }, // Pelago 구역별 공개가와 같음,
        { id: 'suv', name: 'SUV', model: '도요타 포추너급', pax: 4, bags: 3, price: { A: 82000, B: 92000, C: 105000 } },
        { id: 'van', name: '밴', model: '도요타 커뮤터 VIP', pax: 8, bags: 8, price: { A: 92000, B: 104000, C: 119000 } },
        { id: 'premium', name: '프리미엄', model: '도요타 알파드', pax: 4, bags: 4, price: { A: 210000, B: 235000, C: 260000 } }
      ],
      overtime: 9000, // 시간당 (약 200바트)
      bench: [
        { who: '클룩 방콕 8시간 차량투어 · 이코노미', price: 92900, note: '100km 제한' },
        { who: '몽키트래블 랏프라오→라차캄 18홀 · 승용차', price: 102675, note: '' }
      ],
      benchLabel: '같은 조건 타사 판매가 (2026-12-02 확인, 승용 1대)',
      partners: [
        { net: 'pelago', region: 'bangkok', name: 'Pelago', type: '왕복+대기', title: '방콕 골프장 왕복 전세 · 18홀 대기 6시간', krw: 70560, from: '70,560원부터', url: 'https://www.pelago.com/ko/activity/pe2e1e7bg-golf-course-private-charter-round-trip-service-in-bangkok-thailand-bangkok' },
        { net: 'kkday', region: 'bangkok', name: 'KKday', type: '왕복+대기', title: '방콕 골프장 왕복 전세 · 같은 공급사', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/158828' },
        { net: 'kkday', region: 'bangkok', name: 'KKday', type: '골프+차량', title: '무앙깨우 골프 18홀 + 왕복 차량', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/624424' },
        { net: 'klook', region: 'bangkok', name: '클룩', type: '시간제', title: 'TTD Global 기사 포함 대절 · 골프백은 못 싣는다고 표기', krw: 91500, from: '$65.39부터', url: 'https://www.klook.com/ko/activity/1596-private-car-charter-thailand-bangkok/' },
        { net: 'waug', region: ['bangkok', 'pattaya'], name: '와그', type: '시간제', title: '방콕·파타야 12시간 밴 대절', krw: 166830, from: '166,830원', url: 'https://www.waug.com/ko/activities/120581' },
        // 2026-12-04 추가: 파타야·치앙마이·후아힌·푸켓
        { net: 'waug', region: ['bangkok', 'pattaya', 'huahin'], name: '와그', type: '공항 픽업', title: '방콕 공항↔방콕·파타야·후아힌 숙소 · 공항 대기 2시간', krw: 22300, from: '$15.92부터', url: 'https://www.waug.com/en/activities/141600' },
        { net: 'waug', region: 'pattaya', name: '와그', type: '골프 패키지', title: '파타야 하드록 호텔 + 54홀 + 11인승 전용 밴 (공항 픽업 포함)', krw: 580600, from: '$414.72', url: 'https://www.waug.com/en/activities/143734' },
        { net: 'kkday', region: 'huahin', name: 'KKday', type: '편도', title: '방콕↔후아힌 전용차 · 골프백은 미리 알리면 적재', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/771313' },
        { net: 'kkday', region: 'chiangmai', name: 'KKday', type: '골프+차량', title: '로열 치앙마이 골프 18홀 · 시내 왕복 차량 옵션', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/530388' },
        { net: 'kkday', region: 'chiangmai', name: 'KKday', type: '골프+차량', title: '노스힐 골프 18홀 · 시내↔골프장 전용 밴 옵션', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/284793' },
        { net: 'kkday', region: 'chiangmai', name: 'KKday', type: '골프 패키지', title: '치앙마이 2박 3일 · 2라운드 + 공항·골프장 전용 밴', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/548098' },
        { net: 'klook', region: 'phuket', name: '클룩', type: '공항 픽업', title: '푸켓 공항↔빠똥·까론·올드타운 숙소 전용차', krw: 26600, from: '$19부터', url: 'https://www.klook.com/ko/airport-transfers/service/hkt-phuket-international-airport' },
        { net: 'klook', region: 'phuket', name: '클룩', type: '시간제', title: '푸켓 8시간 기사 포함 대절 · 골프백은 예약 전 확인', krw: 117000, from: '$83.59', url: 'https://www.klook.com/ko/activity/5391-custom-tour-phuket/' },
        { net: 'kiwitaxi', region: ['bangkok', 'pattaya', 'chiangmai', 'huahin', 'phuket'], name: 'Kiwitaxi', type: '공항 픽업', title: '태국 공항↔숙소 전용차 · 경로 넣으면 정찰가', krw: null, from: '사이트에서 확인', url: 'https://kiwitaxi.com/en/thailand' },
        { net: 'gettransfer', region: ['bangkok', 'pattaya', 'chiangmai', 'huahin', 'phuket'], name: 'GetTransfer', type: '왕복 견적', title: '호텔→골프장 경로를 넣으면 기사들이 가격 제시', krw: null, from: '견적 받기', url: 'https://gettransfer.com/' },
        { net: 'getrentacar', region: ['bangkok', 'chiangmai', 'huahin', 'phuket'], name: 'GetRentacar', type: '렌터카', cat: 'rent', title: '태국 현지 렌터카 업체 예약 (국제운전면허 필요)', krw: null, from: '사이트에서 확인', url: 'https://getrentacar.com/en/thailand' },
        { net: 'yesim', region: ['bangkok', 'pattaya', 'chiangmai', 'huahin', 'phuket'], name: 'Yesim', type: 'eSIM', cat: 'esim', title: '태국 데이터 eSIM · QR로 바로 개통', krw: 4000, from: '$2.86부터', url: 'https://yesim.tech/country/thailand/' },
        { net: 'saily', region: ['bangkok', 'pattaya', 'chiangmai', 'huahin', 'phuket'], name: 'Saily', type: 'eSIM', cat: 'esim', title: '태국 데이터 eSIM · 앱으로 설치', krw: 4200, from: '$2.99부터', url: 'https://saily.com/esim-thailand/' }
      ]
    },
    // 일본: NearMe 정액 왕복(도쿄 29,800엔·지바 48,000엔, 4인)과 클룩 10시간 대절($391) 참고. 1엔≈9.2원
    JP: {
      label: '일본',
      speed: 55,
      zones: [{ id: 'A', max: 50 }, { id: 'B', max: 80 }, { id: 'C', max: 120 }],
      cars: [
        { id: 'sedan', name: '세단 하이어', model: '도요타 크라운급', pax: 3, bags: 3, price: { A: 265000, B: 395000, C: 470000 } },
        { id: 'alphard', name: '알파드', model: '도요타 알파드·벨파이어', pax: 5, bags: 5, price: { A: 320000, B: 460000, C: 545000 } },
        { id: 'hiace', name: '하이에이스', model: '도요타 하이에이스 그랜드캐빈', pax: 9, bags: 9, price: { A: 370000, B: 510000, C: 600000 } }
      ],
      overtime: 55000, // 시간당 (약 6,000엔)
      bench: [
        { who: 'NearMe 도쿄 23구↔지바 골프장 정액 왕복 · 4인', price: 441600, note: '48,000엔' },
        { who: '클룩 도쿄 출발 10시간 대절 · 세단', price: 545000, note: '$391' }
      ],
      benchLabel: '같은 조건 타사 판매가 (2026-12-02 확인, 차량 1대)',
      partners: [
        { net: '', region: 'tokyo', name: 'NearMe', type: '왕복', title: '도쿄 23구↔골프장 정액 왕복 · 4인 · 수수료 없음', krw: 274000, from: '29,800엔부터', url: 'https://app.nearme.jp/ko/golf-shuttle' },
        { net: 'kkday', region: 'tokyo', name: 'KKday', type: '왕복', title: '도쿄→지바·사이타마·이바라키 골프장 전세 · 9인', krw: null, from: '사이트에서 확인', url: 'https://livejapan.com/en/ka0147086' },
        { net: 'kkday', region: 'tokyo', name: 'KKday', type: '골프+차량', title: '지바 PGM 골프 + 나리타산 투어 · 2인~ · 10시간', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/285144' },
        { net: 'kiwitaxi', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'Kiwitaxi', type: '편도', title: '일본 공항↔호텔 픽업 · 차종 선택', krw: null, from: '사이트에서 확인', url: 'https://kiwitaxi.com/en/japan' },
        { net: 'gettransfer', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'GetTransfer', type: '왕복 견적', title: '호텔→골프장 경로를 넣으면 기사들이 가격 제시', krw: null, from: '견적 받기', url: 'https://gettransfer.com/' },
        { net: 'welcomepickups', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'Welcome Pickups', type: '편도', title: '공항↔호텔 픽업 · 기사가 이름표 들고 마중', krw: null, from: '사이트에서 확인', url: 'https://welcomepickups.com' },
        { net: 'intui', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'intui.travel', type: '편도', title: '공항↔호텔 픽업 · 차종 선택', krw: null, from: '사이트에서 확인', url: 'https://intui.travel' },
        { net: 'qeeq', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'QEEQ', type: '렌터카', cat: 'rent', title: '여러 렌터카 회사 가격 비교', krw: null, from: '사이트에서 확인', url: 'https://qeeq.com' },
        { net: 'getrentacar', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'GetRentacar', type: '렌터카', cat: 'rent', title: '현지 렌터카 업체 예약', krw: null, from: '사이트에서 확인', url: 'https://getrentacar.com' },
        { net: 'economybookings', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'Economybookings', type: '렌터카', cat: 'rent', title: '렌터카 가격 비교·예약', krw: null, from: '사이트에서 확인', url: 'https://www.economybookings.com' },
        { net: 'yesim', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'Yesim', type: 'eSIM', cat: 'esim', title: '일본 데이터 eSIM · QR로 바로 개통', krw: null, from: '사이트에서 확인', url: 'https://yesim.tech' },
        { net: 'saily', region: ['tokyo', 'fuji', 'okinawa', 'hokkaido'], name: 'Saily', type: 'eSIM', cat: 'esim', title: '일본 데이터 eSIM · 앱으로 설치', krw: null, from: '사이트에서 확인', url: 'https://saily.com' },
        { net: 'klook', region: ['tokyo', 'fuji'], name: '클룩', type: '시간제', title: '도쿄 출발 후지 지역 골프 전세 · 10시간', krw: 547000, from: '$391부터', url: 'https://www.klook.com/ko/activity/150851-mt-fuji-golf-day-tour-by-private-car-tokyo-green-fee-not-included/' },
        { net: 'kkday', region: 'okinawa', name: 'KKday', type: '왕복+대기', title: '나하↔골프장 셔틀 7·10시간', krw: 264000, from: '28,700엔부터', url: 'https://livejapan.com/en/in-tokyo/in-pref-other/in-pref-okinawa/activity-car_charter_and_private_transfers/ka0570990/' },
        { net: 'veltra', region: 'okinawa', name: 'Veltra', type: '편도', title: '나하↔골프장 전용차 · 최대 9명', krw: 105000, from: '$74.66부터', url: 'https://www.veltra.com/en/a_ynhx18cdjdn6-okinawa-naha-city-golf-course-private-transfer-service-up' },
        { net: 'kkday', region: 'hokkaido', name: 'KKday', type: '편도', title: '신치토세·삿포로↔골프장 전용차', krw: 131000, from: '14,286엔부터', url: 'https://livejapan.com/en/in-tokyo/in-pref-tokyo/in-shinjuku/activity-car_charter_and_private_transfers/ka0285103' }
      ]
    },
    // 베트남: Hoian Private Car(다낭 골프장 왕복 승용 1,000,000동), Vietnam Vacation(하노이 1,700,000동) 참고. 1동≈0.054원
    VN: {
      label: '베트남',
      speed: 40,
      zones: [{ id: 'A', max: 25 }, { id: 'B', max: 45 }, { id: 'C', max: 90 }],
      cars: [
        { id: 'sedan', name: '승용차', model: '도요타 비오스급', pax: 3, bags: 2, price: { A: 49000, B: 59000, C: 89000 } },
        { id: 'suv', name: 'SUV 7인승', model: '도요타 이노바·포추너급', pax: 4, bags: 4, price: { A: 55000, B: 65000, C: 99000 } },
        { id: 'van', name: '미니밴 16인승', model: '포드 트랜짓', pax: 8, bags: 8, price: { A: 65000, B: 76000, C: 120000 } },
        { id: 'limo', name: '리무진 밴', model: '디카(DCar) 리무진', pax: 6, bags: 6, price: { A: 105000, B: 125000, C: 165000 } }
      ],
      overtime: 10000, // 시간당 (약 $7)
      bench: [
        { who: 'Hoian Private Car 다낭→몽고메리 링크스 왕복 · 승용차', price: 54000, note: '1,000,000동' },
        { who: 'Vietnam Vacation 하노이→반찌·킹스아일랜드 왕복 · 승용차', price: 92000, note: '1,700,000동' }
      ],
      benchLabel: '같은 조건 현지 업체 판매가 (2026-12-02 확인)',
      partners: [
        { net: 'waug', region: 'danang', name: '와그', type: '왕복+대기', title: '다낭 호텔↔골프장 왕복 · 몽고메리·BRG·바나힐 등', krw: 57700, from: '$41.21', url: 'https://www.waug.com/ko/activities/129576' },
        { net: 'musement', region: 'danang', name: 'Musement', type: '편도', title: '다낭↔몽고메리 링크스 전용차', krw: 23800, from: '$17부터', url: 'https://www.musement.com/us/da-nang-16/private-transfer-between-da-nang-and-montgomerie-links-golf-course-423226/' },
        { net: 'expedia', region: 'danang', name: 'Expedia', type: '편도', title: '다낭 시내↔몽고메리 링크스 전용차', krw: 20200, from: '$14.40부터', url: 'https://www.expedia.com/things-to-do/private-transfer-da-nang-city-to-from-montgomerie-links-golf-da-nang.a46415876.activity-details' },
        { net: 'pelago', region: 'danang', name: 'Pelago', type: '편도', title: '다낭 공항↔빈펄 남호이안 골프', krw: 47800, from: '$34.15부터', url: 'https://www.pelago.com/en/activity/prkq6twyx-private-transfer-da-nang-airport-to-from-vinpearl-resort-golf-nam-hoi-an-da-nang/' },
        { net: 'waug', region: 'hanoi', name: '와그', type: '왕복+대기', title: '하노이 골프장 왕복', krw: 129600, from: '$92.57', url: 'https://www.waug.com/ko/activities/128462' },
        { net: 'kkday', region: 'hanoi', name: 'KKday', type: '골프+차량', title: '스카이레이크 18홀 + 전용차', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/621934' },
        { net: 'waug', region: 'hcm', name: '와그', type: '왕복+대기', title: '호치민 골프장 왕복', krw: 148000, from: '$105.69', url: 'https://www.waug.com/ko/activities/128285' },
        { net: 'klook', region: 'hcm', name: '클룩', type: '편도', title: '호치민↔남부 골프장 전용차 · 세단 백 1개, MPV 2개, 밴 4개', krw: 88500, from: '$63.20부터', url: 'https://www.klook.com/ko/activity/71464-private-car-to-golf-course-ho-chi-minh/' },
        { net: 'kkday', region: 'hcm', name: 'KKday', type: '골프+차량', title: '송베 골프 18홀 + 전용차', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/579452' },
        { net: 'kkday', region: 'hcm', name: 'KKday', type: '골프+차량', title: '더 블러프 호짬 18홀 + 전용차', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/579063' },
        { net: 'kkday', region: 'hcm', name: 'KKday', type: '골프+차량', title: '노바월드 판티엣 18홀 + 전용차 · 편도 약 2시간 45분', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/580975' },
        { net: 'waug', region: 'nhatrang', name: '와그', type: '왕복+대기', title: '나트랑 골프장 왕복', krw: 53000, from: '$37.88', url: 'https://www.waug.com/ko/activities/129565' },
        { net: 'kkday', region: 'phuquoc', name: 'KKday', type: '골프+차량', title: '빈펄 푸꾸옥 18홀 + 전용차', krw: null, from: '사이트에서 확인', url: 'https://www.kkday.com/ko/product/578466' },
        // 2026-12-04 추가
        { net: 'klook', region: 'nhatrang', name: '클룩', type: '시간제', title: '나트랑 4·8시간 기사 포함 대절 · 골프백은 예약 전 확인', krw: 33700, from: '$24.05부터', url: 'https://www.klook.com/ko/activity/19380-private-car-charter-nha-trang/' },
        { net: 'klook', region: 'danang', name: '클룩', type: '시간제', title: '호이안·다낭 4·8·12시간 기사 포함 대절 (거리 한도 있음) · 골프백은 예약 전 확인', krw: 43300, from: '$30.95부터', url: 'https://www.klook.com/ko/activity/6342-private-car-charter-hoi-an/' },
        { net: 'kiwitaxi', region: ['hcm', 'nhatrang'], name: 'Kiwitaxi', type: '공항 픽업', title: '베트남 공항↔숙소 전용차 · 경로 넣으면 정찰가', krw: null, from: '사이트에서 확인', url: 'https://kiwitaxi.com/en/vietnam' },
        { net: 'gettransfer', region: ['hcm', 'phuquoc', 'danang', 'nhatrang', 'hanoi'], name: 'GetTransfer', type: '왕복 견적', title: '호텔→골프장 경로를 넣으면 기사들이 가격 제시', krw: null, from: '견적 받기', url: 'https://gettransfer.com/' },
        { net: 'yesim', region: ['hcm', 'phuquoc', 'danang', 'nhatrang', 'hanoi'], name: 'Yesim', type: 'eSIM', cat: 'esim', title: '베트남 데이터 eSIM · QR로 바로 개통', krw: 3900, from: '$2.75부터', url: 'https://yesim.tech/country/vietnam/' },
        { net: 'saily', region: ['hcm', 'phuquoc', 'danang', 'nhatrang', 'hanoi'], name: 'Saily', type: 'eSIM', cat: 'esim', title: '베트남 데이터 eSIM · 앱으로 설치', krw: 5600, from: '$3.99부터', url: 'https://saily.com/esim-vietnam/' }
      ]
    }
  };
  // 제휴 ID. 사이트에서 TeegodaTransfer.config({ klook: 'aid값', kkday: 'cid값' }) 로 넣으면 링크에 붙음
  const AFF = {};
  const AFF_PARAM = { klook: 'aid', kkday: 'cid' };
  // Travelpayouts 경유 제휴: config({ tp: { klook: 'campaign_id=…&marker=…&p=…&trs=…' } }) 이면 tp.media 링크로 감쌉니다.
  const affUrl = pt => { const tp = AFF.tp && AFF.tp[pt.net]; if (tp && new URL(pt.url).hostname.includes(pt.net)) return `https://tp.media/r?${tp}&u=${encodeURIComponent(pt.url)}`; const id = AFF[pt.net], k = AFF_PARAM[pt.net]; if (!id || !k) return pt.url; const u = new URL(pt.url); u.searchParams.set(k, id); return u.toString(); };
  const WAIT = { 18: 6, 27: 7, 36: 9 }; // 홀 수별 포함 대기 시간
  const SPEED = 45; // 시내 평균 km/h (예상 이동시간 계산용)

  // 표시 통화: 방문자 언어와 같게(한국어=원, 日本語=엔, 中文=위안, English=달러). config({ cur, krwPer }) 로 바꿉니다.
  // 요금표는 원화로 들고 있고, krwPer(1단위가 몇 원인지)로 나눠 보여줍니다.
  const CUR = { cur: 'KRW', krwPer: 1 };
  const won = n => {
    if (CUR.cur === 'KRW' || !(CUR.krwPer > 0)) return Math.round(n).toLocaleString('ko-KR') + '원';
    const v = n / CUR.krwPer;
    if (CUR.cur === 'USD') return '$' + Math.round(v).toLocaleString('en-US');
    if (CUR.cur === 'CNY') return '¥' + Math.round(v).toLocaleString('zh-CN');
    return '¥' + (Math.round(v / 10) * 10).toLocaleString('ja-JP');
  };
  // 상품 시작가: 원화 값(krw)이 있으면 방문자 통화로 바꾸고, 없으면('사이트에서 확인' 등) 원문 그대로.
  // 예약처가 방문자 통화로 값을 내놨으면($66, 29,800엔) 환산하지 않고 그 값을 그대로 씁니다.
  const native = f => { const m = /^\$([\d,.]+)/.exec(f) || /^([\d,]+)엔/.exec(f); if (!m) return null; const v = Number(m[1].replace(/,/g, '')); return f[0] === '$' ? (CUR.cur === 'USD' ? '$' + Math.round(v).toLocaleString('en-US') : null) : (CUR.cur === 'JPY' ? '¥' + v.toLocaleString('ja-JP') : null); };
  const fromOf = pt => pt.krw ? (native(pt.from || '') || won(pt.krw)) + (/부터/.test(pt.from || '') ? '부터' : '') : pt.from;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };

  const CSS = `
.tgx-btn{display:inline-flex;align-items:center;gap:8px;border:1.5px dashed var(--green,#0f6b3e);background:transparent;color:var(--green,#0f6b3e);border-radius:10px;padding:9px 14px;font:700 14px/1.2 inherit;cursor:pointer;min-height:40px}
.tgx-btn:hover{background:color-mix(in srgb,var(--green,#0f6b3e) 8%,transparent)}
.tgx-btn{padding:4px 14px 4px 6px}
.tgx-btn svg{width:90px;height:46px;flex:none}
.tgx-nw{white-space:nowrap}
.tgx-btn .tgx-crew{width:auto;height:36px;flex:none;margin:2px 0}
.tgx-crewst{position:absolute;bottom:6px;right:calc(42% - 150px);height:70px;width:auto;animation:tgx-hop 1.4s ease-in-out infinite}
@keyframes tgx-hop{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
.tgx-scrim{position:fixed;inset:0;z-index:1000;background:#0008;display:flex;align-items:flex-end;justify-content:center}
@media(min-width:760px){.tgx-scrim{align-items:center;padding:24px}}
.tgx{--tl:light-dark(#e1e7e2,#24342b);--tc:light-dark(#fff,#15201a);--ts:light-dark(#5a6b60,#9db0a3);--tsoft:light-dark(#e7f3ec,#173325);color-scheme:light dark;background:var(--tc);color:light-dark(#0f1a14,#e8efe9);width:min(720px,100%);max-height:92svh;overflow:auto;border-radius:18px 18px 0 0;box-shadow:0 20px 60px #0006;font:15px/1.5 "Noto Sans KR",system-ui,sans-serif}
@media(min-width:760px){.tgx{border-radius:18px}}
.tgx *{box-sizing:border-box;min-width:0}
.tgx-hd{position:sticky;top:0;z-index:2;background:var(--tc);display:flex;gap:12px;align-items:flex-start;padding:18px 20px 12px;border-bottom:1px solid var(--tl)}
.tgx-hd h2{margin:0;font-size:20px;letter-spacing:-.02em}
.tgx-hd p{margin:2px 0 0;color:var(--ts);font-size:14px}
.tgx-x{margin-left:auto;border:0;background:var(--tsoft);border-radius:10px;width:40px;height:40px;font-size:20px;cursor:pointer;color:inherit;flex:none}
.tgx-flag{display:inline-block;font-size:12px;font-weight:700;background:#ffd23f;color:#3a2d00;border-radius:6px;padding:1px 7px;margin-left:6px;vertical-align:3px}
.tgx-bd{padding:6px 20px 20px}
.tgx-sec{padding:14px 0;border-bottom:1px solid var(--tl)}
.tgx-sec:last-child{border-bottom:0}
.tgx-sec h3{margin:0 0 10px;font-size:15px}
.tgx-route{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center}
.tgx-dot{width:12px;height:12px;border-radius:50%;border:3px solid var(--green,#0f6b3e);background:var(--tc)}
.tgx-dot.end{background:var(--green,#0f6b3e)}
.tgx-line{width:2px;height:22px;background:var(--tl);margin-left:5px}
.tgx-route b{font-size:15px}
.tgx-route .t{white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700}
.tgx-route .s{color:var(--ts);font-size:13px}
.tgx-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.tgx-seg{display:flex;border:1px solid var(--tl);border-radius:10px;overflow:hidden}
.tgx-seg button{border:0;background:transparent;color:inherit;padding:8px 14px;cursor:pointer;font:inherit;min-height:40px}
.tgx-seg button[aria-pressed=true]{background:light-dark(#0f1a14,#e8efe9);color:var(--tc);font-weight:700}
.tgx-in{flex:1 1 220px;border:1px solid var(--tl);background:transparent;color:inherit;border-radius:10px;padding:9px 12px;font:inherit;font-size:16px;min-height:42px}
.tgx-step{display:flex;align-items:center;gap:10px;border:1px solid var(--tl);border-radius:10px;padding:4px 6px 4px 12px}
.tgx-step span{font-size:14px;color:var(--ts)}
.tgx-step b{min-width:1.5em;text-align:center;font-variant-numeric:tabular-nums}
.tgx-step button{width:34px;height:34px;border:0;border-radius:8px;background:var(--tsoft);color:inherit;font-size:18px;cursor:pointer}
.tgx-step button:disabled{opacity:.35;cursor:default}
.tgx-cars{display:grid;gap:8px}
.tgx-car{display:grid;grid-template-columns:84px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;border:1.5px solid var(--tl);background:transparent;color:inherit;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit}
.tgx-car[aria-pressed=true]{border-color:var(--green,#0f6b3e);background:var(--tsoft)}
.tgx-car:disabled{opacity:.45;cursor:not-allowed}
.tgx-car svg{width:84px;height:43px}
.tgx-scene{--hill1:light-dark(#cfe8d9,#16301f);--hill2:light-dark(#a9d7b8,#1d3d29);--road:light-dark(#5b6670,#2b3138);--bld:light-dark(#b9c6d6,#22303f);position:relative;height:150px;overflow:hidden;background:linear-gradient(light-dark(#dff2ff,#0f2233),light-dark(#f4fbff,#15283a))}
.tgx-bg{position:absolute;inset:0;width:100%;height:100%}
.tgx-ride{position:absolute;bottom:2px;left:calc(58% - 200px);width:200px;height:103px;animation:tgx-drive 1.6s cubic-bezier(.2,.7,.2,1) both}
.tgx-still{animation:none}
.tgx-bob{animation:tgx-bob .5s ease-in-out infinite alternate;transform-origin:120px 110px}
@keyframes tgx-drive{from{left:-200px}}
@keyframes tgx-bob{to{transform:translateY(-2px)}}
@media(prefers-reduced-motion:reduce){.tgx-ride,.tgx-bob,.tgx-crewst{animation:none}}
.tgx-car .n{font-weight:700}
.tgx-car .m{font-size:13px;color:var(--ts)}
.tgx-car .p{font-weight:900;font-size:17px;white-space:nowrap;text-align:right}
.tgx-car .pp{font-size:12px;color:var(--ts);font-weight:400;display:block}
.tgx-rec{font-size:11px;font-weight:700;background:var(--green,#0f6b3e);color:#fff;border-radius:5px;padding:1px 6px;margin-left:6px;vertical-align:2px}
.tgx-inc{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:4px 20px;margin:0;padding:0;list-style:none;font-size:14px}
.tgx-inc li::before{content:"✓ ";color:var(--green,#0f6b3e);font-weight:700}
.tgx-inc li.no::before{content:"– ";color:var(--ts)}
.tgx-bench{font-size:13px;color:var(--ts);margin:10px 0 0;display:grid;gap:2px}
.tgx-bench s{white-space:nowrap}
.tgx-ft{position:sticky;bottom:0;background:var(--tc);border-top:1px solid var(--tl);padding:12px 20px calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:12px;align-items:center}
.tgx-tot{font-size:13px;color:var(--ts)}
.tgx-tot b{display:block;font-size:22px;color:light-dark(#0f1a14,#e8efe9);font-weight:900;white-space:nowrap}
.tgx-pts{display:grid;gap:8px}
.tgx-pt{display:flex;justify-content:space-between;gap:12px;align-items:center;border:1.5px solid var(--tl);border-radius:12px;padding:10px 14px;color:inherit;text-decoration:none}
.tgx-pt:hover{border-color:var(--green,#0f6b3e);background:var(--tsoft)}
.tgx-ty{font-size:11px;font-weight:700;border:1px solid var(--tl);border-radius:5px;padding:0 5px;margin-left:6px;color:var(--ts)}
.tgx-pt .m{display:block;font-size:13px;color:var(--ts)}
.tgx-pt .p{font-weight:900;white-space:nowrap;text-align:right}
.tgx-pt .pp{display:block;font-size:12px;font-weight:700;color:var(--green,#0f6b3e)}
.tgx-go{margin-left:auto;border:0;display:inline-flex;align-items:center;text-decoration:none;border-radius:12px;background:#ffd23f;color:#3a2d00;font:900 16px/1 inherit;padding:0 22px;min-height:50px;cursor:pointer}
.tgx-go:disabled{opacity:.5;cursor:default}
.tgx-done{text-align:center;padding:36px 20px 28px}
.tgx-done h3{font-size:20px;margin:10px 0 6px}
.tgx-done p{color:var(--ts);margin:0 auto;max-width:44ch}
.tgx-warn{font-size:13px;color:#d6402b;margin:8px 0 0}
`;

  // ---- 캐디 마스코트(사이트 #55 그림에서 머리만 가져옴) + 차 타는 장면 ----
  const INK = '#2a1d12';
  const face = e => `<circle cx="80" cy="112" r="7" fill="${INK}"/><circle cx="120" cy="112" r="7" fill="${INK}"/><circle cx="82.5" cy="109.5" r="2.4" fill="#fff"/><circle cx="122.5" cy="109.5" r="2.4" fill="#fff"/><ellipse cx="66" cy="128" rx="8" ry="5" fill="#ff8fa3" opacity=".55"/><ellipse cx="134" cy="128" rx="8" ry="5" fill="#ff8fa3" opacity=".55"/>${e || ''}`;
  const HEADS = {
    // 태국 창창(코끼리)
    TH: () => { const col = '#a7b3cc', acc = '#d4a017'; return `<ellipse cx="44" cy="112" rx="34" ry="42" fill="#97a3be"/><ellipse cx="156" cy="112" rx="34" ry="42" fill="#97a3be"/><ellipse cx="46" cy="114" rx="22" ry="30" fill="#f3b9c6"/><ellipse cx="154" cy="114" rx="22" ry="30" fill="#f3b9c6"/><ellipse cx="100" cy="110" rx="50" ry="46" fill="${col}"/>` + face(`<path d="M92 122 Q90 150 104 164 Q118 176 124 162 Q114 164 108 154 Q104 140 108 122Z" fill="${col}" stroke="#8f9bb6" stroke-width="1.5"/><path d="M98 134 h8 M98 144 h9" stroke="#8f9bb6" stroke-width="1.6"/><path d="M84 132 q-6 8 -2 14" stroke="#fffdf4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M116 132 q6 8 2 14" stroke="#fffdf4" stroke-width="5" fill="none" stroke-linecap="round"/>`) + `<path d="M70 76 Q100 62 130 76 L126 84 Q100 74 74 84Z" fill="${acc}"/><path d="M90 70 L100 36 L110 70Z" fill="${acc}"/><circle cx="100" cy="36" r="4" fill="${acc}"/><circle cx="100" cy="74" r="4.5" fill="#d7263d"/><circle cx="84" cy="78" r="2.6" fill="#2a8c5a"/><circle cx="116" cy="78" r="2.6" fill="#2a8c5a"/>`; },
    // 일본 마루(시바견)
    JP: () => { const col = '#e3963f', acc = '#d7263d', cr = '#fff4e2'; return `<path d="M52 92 L62 42 L94 70Z" fill="${col}"/><path d="M148 92 L138 42 L106 70Z" fill="${col}"/><path d="M62 82 L66 56 L84 72Z" fill="${cr}"/><path d="M138 82 L134 56 L116 72Z" fill="${cr}"/><ellipse cx="100" cy="112" rx="58" ry="48" fill="${col}"/><path d="M50 122 Q100 168 150 122 Q140 160 100 160 Q60 160 50 122Z" fill="${cr}"/><ellipse cx="100" cy="134" rx="26" ry="18" fill="${cr}"/><ellipse cx="80" cy="98" rx="6" ry="3.4" fill="${cr}"/><ellipse cx="120" cy="98" rx="6" ry="3.4" fill="${cr}"/>` + face(`<ellipse cx="100" cy="128" rx="7.5" ry="5.5" fill="${INK}"/><path d="M93 138 q7 6 14 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`) + `<path d="M50 84 Q100 58 150 84 L148 92 Q100 72 52 92Z" fill="#fff"/><path d="M52 90 Q100 70 148 90 Q170 96 176 104 Q150 92 100 86 Q60 86 52 90Z" fill="${acc}"/><circle cx="100" cy="78" r="6" fill="${acc}"/>`; },
    // 베트남 꾸이(금거북)
    VN: () => { const col = '#86c46c'; return `<ellipse cx="100" cy="112" rx="50" ry="44" fill="${col}"/><ellipse cx="100" cy="134" rx="28" ry="16" fill="#a6d891"/><path d="M78 76 q22 -10 44 0" stroke="#6aa755" stroke-width="4" fill="none" stroke-linecap="round"/>` + face(`<ellipse cx="93" cy="130" rx="2.4" ry="2" fill="#3f6e33"/><ellipse cx="107" cy="130" rx="2.4" ry="2" fill="#3f6e33"/><path d="M88 140 q12 9 24 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`) + `<path d="M64 84 Q100 60 136 84 L134 90 Q100 76 66 90Z" fill="#d7263d"/><circle cx="100" cy="72" r="5" fill="#ffd23f"/>`; }
  };
  const head = cc => (HEADS[cc] || HEADS.TH)();
  // 차종별 옆모습 (viewBox 240x110, 바닥 y=100). 실제 차 비율에 맞춘 실루엣과 무채색
  // body: 차체, win: 유리창(마스코트가 운전석 창으로 보임), pil: 창 기둥 x, wh: 바퀴 [x, x, r], eye: 운전석 창 안 얼굴 위치 [x, y, 크기]
  const SHAPES = {
    sedan: { col: '#5b6068', body: 'M14 84 Q14 70 28 68 L66 64 Q86 44 112 42 L150 42 Q170 44 186 62 L214 66 Q228 69 228 80 L228 88 Q228 92 223 92 L19 92 Q14 92 14 88Z', win: 'M74 63 Q92 48 112 47 L148 47 Q162 48 176 62Z', pil: [126], wh: [58, 190, 15], eye: [150, .5], wb: 63 },
    suv: { col: '#a9afb7', body: 'M14 86 Q14 62 28 60 L54 58 Q66 34 86 32 L166 32 Q180 33 190 52 L214 58 Q228 61 228 76 L228 88 Q228 93 222 93 L20 93 Q14 93 14 88Z', win: 'M62 57 Q72 38 88 37 L164 37 Q174 38 182 55Z', pil: [108, 140], wh: [58, 188, 17], eye: [158, .52], wb: 57 },
    van: { col: '#dfe1e4', body: 'M10 88 L10 30 Q10 20 22 20 L178 20 Q194 20 202 34 L218 56 Q228 60 228 72 L228 88 Q228 93 222 93 L16 93 Q10 93 10 88Z', win: 'M22 30 L176 30 Q188 30 194 40 L206 56 L22 56Z', pil: [56, 96, 136], wh: [50, 190, 15], eye: [176, .52], wb: 56 },
    hiace: { col: '#c4c8cd', body: 'M10 88 L10 28 Q10 18 22 18 L186 18 Q200 18 206 30 L218 54 Q228 58 228 72 L228 88 Q228 93 222 93 L16 93 Q10 93 10 88Z', win: 'M22 28 L184 28 Q194 28 198 36 L210 54 L22 54Z', pil: [64, 108, 150], wh: [50, 192, 15], eye: [180, .52], wb: 54 },
    alphard: { col: '#2e3035', body: 'M12 88 L12 40 Q12 26 28 26 L162 26 Q182 26 194 42 L214 60 Q228 64 228 76 L228 88 Q228 93 222 93 L18 93 Q12 93 12 88Z', win: 'M26 34 L160 34 Q176 34 186 46 L198 60 L26 60Z', pil: [70, 120], wh: [54, 190, 16], eye: [170, .52], wb: 60 }
  };
  SHAPES.premium = SHAPES.alphard;
  SHAPES.limo = Object.assign({}, SHAPES.alphard, { col: '#45484e' });
  const ARM = { TH: '#a7b3cc', JP: '#e3963f', VN: '#86c46c' }; // 창틀에 걸친 손 색
  // 나라별로 골프백을 멘 티고다 크루 캐릭터(사이트 crew/ 폴더 그림). 차에 태우지 않고 따로 세워요.
  const CREW = { TH: 'th', JP: 'jp', VN: 'vn', KR: 'kr' };
  const crewImg = (cc, cls) => `<img class="${cls}" src="crew/${CREW[cc] || 'etc'}.webp" alt="" aria-hidden="true">`;
  let uid = 0;
  // 마스코트가 운전석 창으로 보이는 차
  function rideSvg(cc, type, cls) {
    const S = SHAPES[type] || SHAPES.sedan, id = 'tgxw' + (++uid), [w1, w2, r] = S.wh, [ex, k0] = S.eye, k = k0 * (cc === 'VN' ? 1.22 : 1), ey = S.wb - 14, armc = (ARM[cc] || ARM.TH);
    const light = /^#[c-f]/i.test(S.col);
    const wheel = x => `<circle cx="${x}" cy="${100 - r}" r="${r + 3}" fill="#1b1d20"/><circle cx="${x}" cy="${100 - r}" r="${r}" fill="#26292d"/><circle cx="${x}" cy="${100 - r}" r="${r * .55}" fill="#b9bec5"/><circle cx="${x}" cy="${100 - r}" r="${r * .18}" fill="#6d737b"/>`;
    return `<svg class="${cls || ''}" viewBox="0 -14 240 124" aria-hidden="true">
<defs><clipPath id="${id}"><path d="${S.win}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>
<ellipse cx="120" cy="102" rx="108" ry="5" fill="#000" opacity=".16"/>
<g class="tgx-bob">
 <path d="${S.body}" fill="${S.col}" ${light ? 'stroke="#8d939b" stroke-width="1.2"' : ''}/>
 <path d="${S.body}" fill="url(#${id}g)"/>
 <path d="${S.win}" fill="#33404c"/>
 <path d="${S.win}" fill="none" stroke="${light ? '#7b828b' : '#1d1f23'}" stroke-width="2"/>
 ${S.pil.map(x => `<rect x="${x - 2}" y="10" width="4" height="60" fill="${S.col}" clip-path="url(#${id})"/>`).join('')}
 <path d="M24 76 H222" stroke="${light ? '#9aa0a8' : '#00000055'}" stroke-width="1.2"/>
 <rect x="221" y="70" width="7" height="6" rx="2" fill="#f3f0e2"/>
 <rect x="11" y="70" width="5" height="7" rx="2" fill="#9a4a42"/>
 ${wheel(w1)}${wheel(w2)}
</g></svg>`;
  }
  // 모달 상단 장면: 숙소에서 깃발 꽂힌 그린까지 달려가는 차
  function sceneHtml(cc, type, still) {
    return `<div class="tgx-scene" aria-hidden="true">
<svg class="tgx-bg" viewBox="0 0 720 150" preserveAspectRatio="xMidYMax slice">
 <path d="M0 96 Q120 60 250 88 T520 78 T720 84 V150 H0Z" fill="var(--hill1)"/>
 <path d="M0 112 Q160 90 330 108 T720 100 V150 H0Z" fill="var(--hill2)"/>
 <rect x="0" y="118" width="720" height="32" fill="var(--road)"/>
 <path d="M0 134 H720" stroke="#fff" stroke-width="3" stroke-dasharray="22 18" opacity=".7"/>
 <g transform="translate(610 54)"><ellipse cx="20" cy="62" rx="44" ry="10" fill="#7cc576"/><circle cx="20" cy="60" r="4" fill="#1b2a20"/><path d="M20 60 V0" stroke="#fff" stroke-width="3"/><path d="M20 2 l28 9 -28 9z" fill="#ffd23f"/></g>
 <g transform="translate(30 66)" fill="var(--bld)"><rect x="0" y="10" width="26" height="52" rx="2"/><rect x="30" y="0" width="22" height="62" rx="2"/><rect x="56" y="22" width="18" height="40" rx="2"/></g>
</svg>
${rideSvg(cc, type, 'tgx-ride' + (still ? ' tgx-still' : ''))}${crewImg(cc, 'tgx-crewst')}</div>`;
  }

  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style'); s.id = 'tgx-style'; s.textContent = CSS; document.head.appendChild(s);
  }

  function zoneOf(R, km) { return (R.zones.find(z => km <= z.max) || null); }

  function quote(o) {
    const R = RATES[o.country]; if (!R) return null;
    const z = zoneOf(R, o.distanceKm); if (!z) return null;
    const drive = Math.round(o.distanceKm / (R.speed || SPEED) * 60 / 5) * 5;
    const wait = WAIT[o.holes] || 6;
    const cars = R.cars.map(c => {
      const n = Math.max(Math.ceil(o.players / c.pax), Math.ceil(o.bags / c.bags));
      const full = c.price[z.id] * n;
      return { ...c, n, total: o.trip === 'one' ? Math.round(full * 0.6 / 100) * 100 : full };
    });
    const best = cars.filter(c => !['premium', 'limo'].includes(c.id)).sort((a, b) => a.total - b.total)[0];
    return { R, z, drive, wait, cars, best };
  }

  // 지역에 맞는 제휴 상품: 왕복 우선, 가격순, 가격 모르는 상품은 뒤로
  // cat 이 없는 상품만 차량 목록, cat: 'rent'(렌터카)·'esim'(데이터)은 창 아래에 따로 묶어 보여줌
  function partnersFor(country, region, cat) {
    const all = ((RATES[country] && RATES[country].partners) || []).filter(pt => (pt.cat || '') === (cat || ''));
    const local = all.filter(pt => !region || [].concat(pt.region).includes(region));
    const rank = pt => (/왕복/.test(pt.type) ? 0 : 1);
    return (region ? local : all).slice().sort((a, b) => rank(a) - rank(b) || (a.krw == null) - (b.krw == null) || (a.krw || 0) - (b.krw || 0));
  }
  const ptRows = pts => pts.map((pt, i) => `<a class="tgx-pt" href="${esc(affUrl(pt))}" target="_blank" rel="noopener sponsored"><span><b>${esc(pt.name)}</b><span class="tgx-ty">${esc(pt.type || '')}</span>${i === 0 && pt.krw ? `<span class="tgx-rec">${/왕복/.test(pt.type) ? '왕복 최저가' : '최저가'}</span>` : ''}<span class="m">${esc(pt.title)}</span></span><span class="p">${esc(fromOf(pt))}<span class="pp">예약하러 가기 ↗</span></span></a>`).join('');
  const extraSec = (o, cat, h) => { const xs = partnersFor(o.country, o.region, cat); return xs.length ? `<h3 style="margin-top:16px">${esc(h)}</h3><div class="tgx-pts">${ptRows(xs).replace(/<span class="tgx-rec">[^<]*<\/span>/g, '')}</div>` : ''; };
  const LIVE_CAR = { TH: 'sedan', JP: 'alphard', VN: 'suv' };

  // 실제 사이트용(live): 샘플 예상가 없이 제휴 상품 공개가만 보여줌
  function openLive(o) {
    style();
    const pts = partnersFor(o.country, o.region);
    const scrim = document.createElement('div'); scrim.className = 'tgx-scrim';
    scrim.innerHTML = `<div class="tgx" role="dialog" aria-modal="true" aria-labelledby="tgx-h">
<div class="tgx-hd"><div><h2 id="tgx-h">골프장 왕복 차량</h2><p>${esc(o.course || '')}${o.area ? ' · ' + esc(o.area) : ''}${o.date ? ' · ' + esc(o.date) : ''}</p></div><button class="tgx-x" aria-label="닫기">×</button></div>
${sceneHtml(o.country, LIVE_CAR[o.country] || 'sedan', false)}
<div class="tgx-bd"><div class="tgx-sec"><h3>이 지역 골프장 차량 상품</h3><div class="tgx-pts">${ptRows(pts)}</div>
${extraSec(o, 'rent', '직접 운전한다면 · 렌터카')}${extraSec(o, 'esim', '현지 데이터 · eSIM')}
<p class="tgx-bench">가격은 각 예약처에 공개된 시작가(2026-12-03~04 확인)예요. 날짜·인원·차종에 따라 달라지고, 예약과 결제는 예약처에서 해요.</p></div></div>
${pts.length ? `<div class="tgx-ft"><div class="tgx-tot">${esc(pts[0].type)} · ${esc(pts[0].name)}<b>${esc(fromOf(pts[0]))}</b></div><a class="tgx-go" href="${esc(affUrl(pts[0]))}" target="_blank" rel="noopener sponsored">${esc(pts[0].name)}에서 보기 ↗</a></div>` : ''}</div>`;
    const prev = document.activeElement;
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); prev && prev.focus && prev.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
    scrim.querySelector('.tgx-x').onclick = close;
    document.body.appendChild(scrim); scrim.querySelector('.tgx-x').focus();
    return { close };
  }

  function open(opts) {
    if (AFF.live) return openLive(Object.assign({}, opts));
    style();
    const o = Object.assign({ country: 'TH', course: '골프장', area: '', distanceKm: 40, date: '', teeTime: '07:00', holes: 18, players: 2, bags: null, pickup: '', trip: 'round' }, opts || {});
    if (o.bags == null) o.bags = o.players;
    let pick = null, picked = false, done = false, played = false;
    const scrim = document.createElement('div'); scrim.className = 'tgx-scrim';
    scrim.innerHTML = '<div class="tgx" role="dialog" aria-modal="true" aria-labelledby="tgx-h"></div>';
    const box = scrim.firstChild;
    const prevFocus = document.activeElement;
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); prevFocus && prevFocus.focus && prevFocus.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });

    function render() {
      const q = quote(o);
      if (!q) { box.innerHTML = `<div class="tgx-hd"><div><h2 id="tgx-h">차량 예약</h2><p>이 지역은 아직 차량 서비스를 준비 중이에요.</p></div><button class="tgx-x" aria-label="닫기">×</button></div>`; box.querySelector('.tgx-x').onclick = close; return; }
      if (!picked || !q.cars.find(c => c.id === pick)) pick = q.best.id;
      const car = q.cars.find(c => c.id === pick);
      const tee = toMin(o.teeTime);
      const leave = tee - q.drive - 40; // 티오프 40분 전 도착
      const back = tee + q.wait * 60 - 60; // 라운드+식사 뒤 출발(대기 시간 안)
      if (done) {
        box.innerHTML = `${sceneHtml(o.country, pick, false)}<div class="tgx-done"><h3>차량 예약 요청이 접수됐어요</h3><p>${esc(o.course)} · ${esc(o.date)} ${esc(o.teeTime)} 티오프, ${esc(car.name)} ${car.n}대. 기사 배정이 끝나면 카카오톡으로 기사 연락처와 차량 번호를 보내드려요.</p><p class="tgx-warn">시안 화면이에요. 실제로 예약되거나 결제되지 않아요.</p><p style="margin-top:18px"><button class="tgx-go">닫기</button></p></div>`;
        box.querySelector('.tgx-go').onclick = close; return;
      }
      const sum = q.cars.filter(c => c.n === 1);
      // 이 골프장 지역의 제휴 상품만, 왕복 상품 우선·가격순 (가격 모르는 상품은 뒤로)
      const pts = partnersFor(o.country, o.region);
      box.innerHTML = `
<div class="tgx-hd"><div><h2 id="tgx-h">골프장 왕복 차량<span class="tgx-flag">시안 · 샘플 가격</span></h2><p>${esc(o.course)}${o.area ? ' · ' + esc(o.area) : ''} · ${esc(o.date)} ${esc(o.teeTime)} 티오프 · ${o.holes}홀</p></div><button class="tgx-x" aria-label="닫기">×</button></div>
${sceneHtml(o.country, pick, played)}
<div class="tgx-bd">
 <div class="tgx-sec">
  <h3>이동 일정</h3>
  <div class="tgx-route">
   <span class="tgx-dot"></span><div><b>${esc(o.pickup || '숙소')}</b> <span class="s">픽업</span></div><span class="t">${hm(leave)}</span>
   <span class="tgx-line"></span><span class="s">약 ${o.distanceKm}km · ${q.drive}분 · 티오프 40분 전 도착</span><span></span>
   <span class="tgx-dot end"></span><div><b>${esc(o.course)}</b> <span class="s">기사 대기 ${q.wait}시간 포함</span></div><span class="t">${o.teeTime}</span>
   ${o.trip === 'round' ? `<span class="tgx-line"></span><span class="s">라운드·식사 후 같은 차량으로 복귀</span><span></span>
   <span class="tgx-dot"></span><div><b>${esc(o.pickup || '숙소')}</b> <span class="s">도착 예정</span></div><span class="t">${hm(back + q.drive)}</span>` : ''}
  </div>
 </div>
 <div class="tgx-sec">
  <h3>픽업 장소와 인원</h3>
  <div class="tgx-row" style="margin-bottom:10px">
   <div class="tgx-seg" role="group" aria-label="이용 방식"><button data-trip="round" aria-pressed="${o.trip === 'round'}">왕복 + 대기</button><button data-trip="one" aria-pressed="${o.trip === 'one'}">골프장까지 편도</button></div>
   <input class="tgx-in" id="tgx-pickup" placeholder="호텔 이름 또는 주소" value="${esc(o.pickup)}" autocomplete="off">
  </div>
  <div class="tgx-row">
   <div class="tgx-step"><span>인원</span><button data-k="players" data-d="-1" ${o.players <= 1 ? 'disabled' : ''} aria-label="인원 줄이기">−</button><b>${o.players}</b><button data-k="players" data-d="1" ${o.players >= 16 ? 'disabled' : ''} aria-label="인원 늘리기">+</button></div>
   <div class="tgx-step"><span>골프백</span><button data-k="bags" data-d="-1" ${o.bags <= 0 ? 'disabled' : ''} aria-label="골프백 줄이기">−</button><b>${o.bags}</b><button data-k="bags" data-d="1" ${o.bags >= 16 ? 'disabled' : ''} aria-label="골프백 늘리기">+</button></div>
   <div class="tgx-seg" role="group" aria-label="홀 수">${[18, 27, 36].map(h => `<button data-holes="${h}" aria-pressed="${o.holes === h}">${h}홀</button>`).join('')}</div>
  </div>
 </div>
 <div class="tgx-sec">
  <h3>차종 <span class="s" style="font-weight:400;color:var(--ts);font-size:13px">· 인원과 골프백에 맞춰 대수 자동 계산</span></h3>
  <div class="tgx-cars">${q.cars.map(c => `
   <button class="tgx-car" data-car="${c.id}" aria-pressed="${c.id === pick}">${rideSvg(o.country, c.id)}
    <span><span class="n">${esc(c.name)}${c.n > 1 ? ' ×' + c.n + '대' : ''}${c.id === q.best.id ? '<span class="tgx-rec">추천</span>' : ''}</span><span class="m" style="display:block">${esc(c.model)} · 1대 최대 ${c.pax}명 · 골프백 ${c.bags}개</span></span>
    <span class="p">${won(c.total)}<span class="pp">1인 ${won(Math.round(c.total / o.players / 100) * 100)}</span></span>
   </button>`).join('')}</div>
 </div>
 <div class="tgx-sec">
  <h3>포함 / 불포함</h3>
  <ul class="tgx-inc">
   <li>유류비·고속도로 통행료</li><li>${o.trip === 'round' ? `골프장 대기 ${q.wait}시간 (${o.holes}홀 기준)` : '골프장 하차까지'}</li>
   <li>골프백 적재, 호텔 로비 픽업</li><li>기사 연락처 카톡 안내</li>
   <li class="no">초과 대기 시간당 ${won(q.R.overtime)} (현장 결제)</li><li class="no">기사 팁, 주차비</li>
  </ul>
  ${q.R.bench.length && !(q.R.partners || []).length ? `<div class="tgx-bench"><span>${esc(q.R.benchLabel || '')}</span>${q.R.bench.map(b => `<span>${esc(b.who)} <s>${won(b.price)}</s>${b.note ? ' · ' + esc(b.note) : ''}</span>`).join('')}</div>` : ''}
 </div>
 ${pts.length ? `<div class="tgx-sec">
  <h3>제휴처에서 예약하기</h3>
  <div class="tgx-pts">${ptRows(pts)}</div>
  <p class="tgx-bench">위 예상가는 비교용이에요. 예약과 결제는 제휴처에서 하고, 가격은 제휴처 화면이 기준이에요. (2026-12-02 공개가)</p>
 </div>` : ''}
</div>
<div class="tgx-ft"><div class="tgx-tot">${esc(car.name)}${car.n > 1 ? ' ' + car.n + '대' : ''} · ${o.trip === 'round' ? '왕복' : '편도'} · 예상가<b>${won(car.total)}</b></div>${pts.length ? `<a class="tgx-go" href="${esc(affUrl(pts[0]))}" target="_blank" rel="noopener sponsored">${esc(pts[0].name)}에서 예약 ↗</a>` : ''}</div>`;

      box.querySelector('.tgx-x').onclick = close;
      box.querySelectorAll('[data-trip]').forEach(b => b.onclick = () => { o.trip = b.dataset.trip; render(); });
      box.querySelectorAll('[data-holes]').forEach(b => b.onclick = () => { o.holes = +b.dataset.holes; render(); });
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { o[b.dataset.k] = Math.max(b.dataset.k === 'players' ? 1 : 0, o[b.dataset.k] + +b.dataset.d); render(); });
      box.querySelectorAll('[data-car]').forEach(b => b.onclick = () => { pick = b.dataset.car; picked = true; render(); });
      const inp = box.querySelector('#tgx-pickup');
      inp.oninput = () => { o.pickup = inp.value; box.querySelectorAll('.tgx-route b').forEach((el, i) => { if (i !== 1) el.textContent = o.pickup || '숙소'; }); };
      played = true;
    }
    render();
    document.body.appendChild(scrim);
    const f = box.querySelector('#tgx-pickup') || box.querySelector('.tgx-x'); f && f.focus();
    return { close };
  }

  // 카드 안에 넣을 버튼. 해당 국가 요금표가 없으면 빈 문자열(= 버튼 안 보임)
  function button(opts) {
    style();
    if (AFF.live) {
      const pts = partnersFor(opts && opts.country, opts && opts.region);
      if (!opts.region || !pts.length) return '';
      // 버튼 가격은 골프장 왕복 상품 최저가를 우선, 없으면 공항 픽업을 뺀 상품 최저가
      const priced = pts.filter(p => p.krw).sort((a, b) => a.krw - b.krw);
      const lo = priced.find(p => /왕복/.test(p.type)) || priced.find(p => !/공항/.test(p.type));
      return `<button type="button" class="tgx-btn" data-tgx='${esc(JSON.stringify(opts))}'>${crewImg(opts.country, 'tgx-crew')}<span>골프장 왕복 차량 · 상품 ${pts.length}개${lo ? ' · <span class="tgx-nw">' + esc(fromOf(lo)) + '</span>' : ''}</span></button>`;
    }
    if (!RATES[opts && opts.country] || !zoneOf(RATES[opts.country], opts.distanceKm)) return '';
    const q = quote(Object.assign({ players: 2, bags: 2, holes: 18, trip: 'round' }, opts));
    return `<button type="button" class="tgx-btn" data-tgx='${esc(JSON.stringify(opts))}'>${crewImg(opts.country, 'tgx-crew')}<span>골프장 왕복 차량 추가 · <span class="tgx-nw">${won(q.best.total)}부터</span></span></button>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.tgx-btn[data-tgx]');
    if (b) { try { open(JSON.parse(b.dataset.tgx)); } catch (err) { /* 잘못된 데이터면 무시 */ } }
  });

  const config = c => { c = { ...(c || {}) }; if (c.cur) { CUR.cur = c.cur; CUR.krwPer = c.krwPer || 1; } delete c.cur; delete c.krwPer; Object.assign(AFF, c); };
  window.TeegodaTransfer = { open, button, quote, config, RATES };
})();
