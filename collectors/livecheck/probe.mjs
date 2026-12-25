const urls = ['https://teegoda.com/%22site/golf/th/%5C352%5C260%5C200%5C354%5C202%5C260-%5C353%5C240%5C210%5C352%5C261%5C260%5C354%5C213%5C234-%5C352%5C263%5C250%5C355%5C224%5C204-%5C355%5C201%5C264%5C353%5C237%5C275-%5C354%5C271%5C230%5C354%5C225%5C231%5C353%5C247%5C210%5C354%5C235%5C264/index.html%22', 'https://teegoda.com/golf/'];
for (const u of urls) { const r = await fetch(u); const t = await r.text();
  console.log(u, r.status, '추가금액없음', (t.match(/결제 때 추가 금액 없음/g) || []).length, '세금포함', (t.match(/세금 포함/g) || []).length);
  console.log((t.match(/[^<>]{0,50}결제 때 추가 금액 없음/g) || []).slice(0, 3).join('\n')); }
