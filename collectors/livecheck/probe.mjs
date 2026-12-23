// 임시: 바이골프 골프장 페이지에 위치(좌표)가 있는지 확인
for (const id of ['8881', '10064', '95988', '3029', '22548', '24392']) {
  const r = await fetch(`https://www.baigolf.com/course.php?id=${id}`, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' } });
  const t = await r.text(); console.log(id, r.status, t.length);
  for (const m of t.matchAll(/.{60}(?:latitude|longitude|\blat\b|\blng\b|\blon\b|maps\.google|google\.com\/maps|LatLng|geo:|coordinate).{120}/gis)) console.log('   ', m[0].replace(/\s+/g, ' '));
  console.log([...new Set([...t.matchAll(/[^\d.](-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,})/g)].map((m) => m[1]))].slice(0, 5));
  await new Promise((s) => setTimeout(s, 1500));
}
for (const u of ['https://download.geofabrik.de/asia/thailand-latest.osm.pbf', 'https://nominatim.openstreetmap.org/status', 'https://overpass-api.de/api/status', 'https://download.geofabrik.de/index-v1-nogeom.json']) { try { const r = await fetch(u, { method: u.endsWith('pbf') ? 'HEAD' : 'GET', headers: { 'User-Agent': 'teegoda.com golf price comparison' } }); console.log(u, r.status, r.headers.get('content-length')); if (u.endsWith('nogeom.json')) { const j = await r.json(); console.log(j.features.map((f) => f.properties).filter((p) => /japan|thai|viet|china|taiwan|malay|indones|philip|cambod|laos|austral|zealand|gcc|hawaii|oceania|lanka|mauri|scot|korea|kanto|kansai/i.test(p.id)).map((p) => p.id + ' ' + p.urls.pbf).join('\n')); } } catch (e) { console.log(u, e.message); } }
