// 31일 이후(먼 날짜) 가격을 받는 예약처 목록.
// days: 오늘부터 며칠 뒤까지 볼지. 2026-12-22 에 예약처마다 며칠 뒤까지 가격이 열려 있는지 시험 수집으로 확인하고 정했어요.
// files: 수집기가 data/ 에 쓰는 파일 이름(D = 날짜).  cmd: 받을 날짜들이 환경 변수 $D(공백 구분)로 들어와요.
// parts: 날짜를 몇 묶음으로 나눠 동시에 받을지(기본 1 = 한 줄). 요청 간격은 매일 수집과 같거나 더 느려요.
// 가까운 30일은 daily.yml 이 매일 받습니다. 한 달 안쪽 날짜만 여는 곳(자란골프·Golface·골프랜드 등)은 여기 없어요.
const each = (c) => `for d in $D; do ${c} || echo "$d 실패"; done`;
export const SOURCES = {
  // 라쿠텐 국내·해외는 앱 ID 하나로 초당 1회 한도를 나눠 쓰니 반드시 한 작업에서 차례로 받습니다.
  gora: { days: 120, files: ['rakuten-gora-D-japan.json', 'rakuten-gora-overseas-D.json'], cmd: 'node collectors/rakuten-gora/fetch.mjs --dates "$D" --area all --pages all; node collectors/rakuten-gora/overseas.mjs --dates "$D"' },
  accordia: { days: 120, files: ['accordia-D.json'], cmd: 'node collectors/accordia/fetch.mjs --dates "$D" --fee-max 400' },
  // 바이골프: 차단 응답(403)을 받으면 그 줄은 거기서 멈추고 남은 날짜를 더 묻지 않아요. never0: 가격이 0개면 '안 열린 날'이 아니라 못 받은 것이라 다음 날 다시 받아요.
  baigolf: { days: 120, parts: 2, never0: true, files: ['baigolf-D.json'], cmd: 'for d in $D; do node collectors/baigolf/fetch.mjs --date $d; [ $? = 3 ] && { echo "차단 응답이라 남은 날짜는 오늘 받지 않아요 ($d 부터)"; break; }; done; true' },
  golfdigg: { days: 120, files: ['golfdigg-D.json'], cmd: 'node collectors/golfdigg/fetch.mjs --dates "$D"' },
  'golfbooking-vn': { days: 120, files: ['golfbooking-vn-D.json'], cmd: 'node collectors/golfbooking-vn/fetch.mjs --dates "$D"' },
  golft: { days: 100, files: ['golft-D.json'], cmd: 'node collectors/golft/fetch.mjs --dates "$D"' },
  gogolf: { days: 45, files: ['gogolf-D.json'], cmd: 'node collectors/gogolf/fetch.mjs --dates "$D"' },
  maitour: { days: 60, files: ['maitour-D.json'], cmd: 'node collectors/maitour/fetch.mjs --dates "$D"' },
  bluelao: { days: 90, files: ['bluelao-D.json'], cmd: 'node collectors/bluelao/fetch.mjs --dates "$D"' },
  travellao: { days: 90, files: ['travellao-D.json'], cmd: 'node collectors/travellao/fetch.mjs --dates "$D"' },
  swingcm: { days: 90, files: ['swingcm-D.json'], cmd: 'node collectors/swingcm/fetch.mjs --dates "$D"' },
  thaigolfjp: { days: 90, files: ['thaigolfjp-D.json'], cmd: 'node collectors/thaigolfjp/fetch.mjs --dates "$D"' },
  bluemango: { days: 90, files: ['bluemango-D.json'], cmd: 'node collectors/bluemango/fetch.mjs --dates "$D"' },
  tour5: { days: 90, files: ['tour5-D.json'], cmd: 'node collectors/tour5/fetch.mjs --dates "$D"' },
  mgb: { days: 60, files: ['mgb-D.json'], cmd: 'node collectors/mgb/fetch.mjs --dates "$D"' },
  bookgolfvn: { days: 90, files: ['bookgolfvn-D.json'], cmd: 'node collectors/bookgolfvn/fetch.mjs --dates "$D"' },
  golfphuket: { days: 90, files: ['golfphuket-D.json'], cmd: 'node collectors/golfphuket/fetch.mjs --dates "$D"' },
  phuketgolfnet: { days: 90, files: ['phuketgolfnet-D.json'], cmd: 'node collectors/phuketgolfnet/fetch.mjs --dates "$D"' },
  cambodiagd: { days: 90, files: ['cambodiagd-D.json'], cmd: 'node collectors/cambodiagd/fetch.mjs --dates "$D"' },
  phuketleisure: { days: 90, files: ['phuketleisure-D.json'], cmd: 'node collectors/phuketleisure/fetch.mjs --dates "$D"' },
  teetimesvn: { days: 90, files: ['teetimesvn-D.json'], cmd: 'node collectors/teetimesvn/fetch.mjs --dates "$D"' },
  golfsavers: { days: 120, files: ['golfsavers-D.json'], cmd: 'node collectors/golfsavers/fetch.mjs --dates "$D" --budget 200' },
  teeup: { days: 45, files: ['teeup-D.json'], cmd: each('node collectors/teeup/fetch.mjs --date $d') },
  official: { days: 45, files: ['official-D.json'], cmd: each('node collectors/official/fetch.mjs --date $d') },
  golfpang: { days: 60, files: ['golfpang-booking-D.json', 'golfpang-join-D.json'], cmd: each('node collectors/golfpang/fetch.mjs --date $d --kind booking; node collectors/golfpang/fetch.mjs --date $d --kind join') },
  itsgolf: { days: 90, files: ['itsgolf-D.json'], cmd: each('node collectors/itsgolf/fetch.mjs --date $d') },
};
export const NEAR = 30; // 매일 수집이 맡는 날 수(오늘 포함)
export const CYCLE = 7; // 먼 날짜 하나를 다시 받는 간격(일)
export const kstToday = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
