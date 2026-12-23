// 아비아세일즈 Data API 직항 점검(로그만): 1/14 편도 직항 최저가, 1월 날짜별 직항 가격이 있는 날 수(가는 편·오는 편).
const TOKEN = process.env.TRAVELPAYOUTS_TOKEN;
const api = async (path, q) => { const u = new URL('https://api.travelpayouts.com' + path); Object.entries({ ...q, token: TOKEN }).forEach(([k, v]) => u.searchParams.set(k, v)); return (await fetch(u)).json().catch(() => ({})); };
for (const dst of ['BKK', 'DAD', 'FUK', 'CEB', 'XMN', 'CXR', 'HKT', 'CNX', 'SGN', 'KIX']) {
  const d = await api('/aviasales/v3/prices_for_dates', { origin: 'ICN', destination: dst, departure_at: '2027-01-14', currency: 'krw', sorting: 'price', limit: 5, one_way: 'true', direct: 'true' });
  const top = (d.data || []).map((x) => `${x.price}(${x.airline}${x.flight_number})`).join(' ');
  const out = await api('/aviasales/v3/grouped_prices', { origin: 'ICN', destination: dst, departure_at: '2027-01', currency: 'krw', direct: 'true', group_by: 'departure_at' });
  const back = await api('/aviasales/v3/grouped_prices', { origin: dst, destination: 'ICN', departure_at: '2027-01', currency: 'krw', direct: 'true', group_by: 'departure_at' });
  const all = await api('/aviasales/v3/grouped_prices', { origin: 'ICN', destination: dst, departure_at: '2027-01', currency: 'krw', group_by: 'departure_at' });
  const o = Object.keys(out.data || {}), b = Object.keys(back.data || {});
  console.log(`ROW\t${dst}\t1/14직항: ${top || '없음'}\t가는편 직항 ${o.length}/31일\t오는편 직항 ${b.length}/31일\t가는편 전체 ${Object.keys(all.data || {}).length}/31일`);
}
