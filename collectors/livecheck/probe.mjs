const urls = ['https://teegoda.com/golf/th/%EB%8B%88%EC%B9%B8%ED%8B%B0-%EA%B3%A8%ED%94%84-%ED%81%B4%EB%9F%BD-%EB%B0%A9%EC%BD%95/'];
for (const u of urls) { const r = await fetch(u); const t = await r.text();
  console.log(u, r.status, '추가금액없음', (t.match(/결제 때 추가 금액 없음/g) || []).length, '세금포함', (t.match(/세금 포함/g) || []).length);
  console.log((t.match(/[^<>]{0,50}결제 때 추가 금액 없음/g) || []).slice(0, 3).join('\n')); }
