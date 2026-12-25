// 임시 확인: 골프랜드 목록이 새해 날짜를 어떻게 보여 주는지(로그만)
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
for (const d of ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-09', '01/02']) {
  await new Promise((r) => setTimeout(r, 2500));
  const u = 'https://www.golfland.co.kr/web/booking/bookingMain.php?' + new URLSearchParams({ bookingType: '0', tourType: '0', locationCode: '', locationCD: '', searchDate: d, orderType: '', order: '', golfNumber: '', rowPerPage: '100', isMine: '', cpage: '1' });
  const t0 = Date.now(); const r = await fetch(u, { headers: H }); const h = await r.text();
  const rows = h.split(/<tr[\s>]/).slice(1).filter((x) => /jViewBooking" _no=/.test(x));
  console.log(`\n== ${d} HTTP ${r.status} ${h.length}자 ${Date.now() - t0}ms 줄 ${rows.length}`);
  rows.slice(0, 3).forEach((x) => console.log('  ', text(x.replace(/^[^>]*>/, '')).slice(0, 120)));
  if (d === '2027-01-02') {
    console.log('날짜 관련:', [...new Set(h.match(/20(26|27)[-./]\d{1,2}[-./]\d{1,2}/g) || [])].slice(0, 60).join(' '));
    console.log('본문:', text(h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')).slice(0, 2500));
  }
}
