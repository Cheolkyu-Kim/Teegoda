// 호텔 목록(중복 없이) + 호텔 가격 조회처 robots/약관 확인. 키는 출력 안 함.
const K = process.env.CALC_ALPHA_KEY || '';
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const H = {}; let withH = 0;
for (const x of D.items) { const hs = (x.f && x.f.hotel) || []; if (hs.length) withH++; for (const n of hs) { const k = x.c + '|' + n; H[k] = (H[k] || 0) + 1; } }
console.log('HOTELS items ' + D.items.length + ' withHotel ' + withH + ' unique ' + Object.keys(H).length);
const byc = {}; for (const k of Object.keys(H)) { const c = k.split('|')[0]; byc[c] = (byc[c] || 0) + 1; } console.log('BYC ' + JSON.stringify(byc));
console.log('LIST ' + JSON.stringify(Object.entries(H).sort((a, b) => b[1] - a[1])));
const UA = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36' };
for (const u of ['https://www.agoda.com/robots.txt', 'https://www.booking.com/robots.txt', 'https://www.trip.com/robots.txt', 'https://kr.trip.com/robots.txt', 'https://www.expedia.co.kr/robots.txt', 'https://www.hotels.com/robots.txt', 'https://www.google.com/robots.txt', 'https://www.yanolja.com/robots.txt', 'https://www.goodchoice.kr/robots.txt', 'https://www.tripadvisor.co.kr/robots.txt', 'https://www.kayak.co.kr/robots.txt', 'https://www.trivago.co.kr/robots.txt', 'https://www.makemytrip.com/robots.txt', 'https://www.traveloka.com/robots.txt']) {
  try { const r = await fetch(u, { headers: UA }); const t = await r.text(); console.log('ROBOTS ' + u + ' ' + r.status + ' ' + JSON.stringify(t.slice(0, 2500))); } catch (e) { console.log('ROBOTS ' + u + ' ERR ' + e.message); } }
for (const u of ['https://www.agoda.com/info/agoda-terms-conditions.html', 'https://www.booking.com/content/terms.html', 'https://www.trip.com/pages/support/terms', 'https://www.traveloka.com/en-th/termsandconditions']) {
  try { const r = await fetch(u, { headers: UA }); const t = (await r.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); const hits = [...t.matchAll(/.{0,300}(scrap|robot|spider|crawl|automated|screen scraping|data mining).{0,300}/gi)].map((m) => m[0]).slice(0, 6); console.log('TOS ' + u + ' ' + r.status + ' ' + JSON.stringify(hits)); } catch (e) { console.log('TOS ' + u + ' ERR ' + e.message); } }
