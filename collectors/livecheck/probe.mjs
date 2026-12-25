const urls = ['https://teegoda.com/golf/th/'];
for (const u of urls) { const r = await fetch(u); const t = await r.text();
  console.log(u, r.status, '추가금액없음', (t.match(/결제 때 추가 금액 없음/g) || []).length, '세금포함', (t.match(/세금 포함/g) || []).length);
  console.log((t.match(/[^<>]{0,50}결제 때 추가 금액 없음/g) || []).slice(0, 3).join('\n')); }
