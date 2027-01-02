// Xotelo 시험: 이름 검색 → 호텔 키 → 1박 요금(KRW). 
const q = ['Sunrise Lagoon Hotel Pattaya', 'Centara Ayutthaya', 'Dusit Thani Pattaya', 'Vinpearl Resort Nha Trang', 'Sheraton Saigon', 'Solea Mactan Resort Cebu'];
for (const s of q) {
  try { const r = await fetch('https://data.xotelo.com/api/search?query=' + encodeURIComponent(s)); const t = await r.text(); console.log('SEARCH ' + s + ' ' + r.status + ' ' + t.slice(0, 700));
    const j = JSON.parse(t); const k = j.result && j.result.list && j.result.list[0] && j.result.list[0].hotel_key;
    if (k) { const r2 = await fetch(`https://data.xotelo.com/api/rates?hotel_key=${k}&chk_in=2027-01-15&chk_out=2027-01-16&currency=KRW&adults=2`); console.log('RATES ' + k + ' ' + r2.status + ' ' + (await r2.text()).slice(0, 900)); }
  } catch (e) { console.log('ERR ' + s + ' ' + e.message); }
}
const r = await fetch('https://data.xotelo.com/api/list?location_key=g293916&limit=3'); console.log('LIST ' + r.status + ' ' + (await r.text()).slice(0, 1500));
