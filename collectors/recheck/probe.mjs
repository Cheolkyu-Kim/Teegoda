// Golface 티켓 목록 구조(읽기만)
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'zh-TW,en;q=0.6' };
const r = await (await fetch('https://tickets.golface.com.tw/home/ticketList', { headers: H })).text();
const i = r.indexOf('最低每人'); console.log(r.slice(Math.max(0, i - 4500), i + 800));
console.log('\npaging:', [...new Set([...r.matchAll(/(?:href|data-\w+|onclick)="([^"]*(?:page|Page)[^"]*)"/g)].map((m) => m[1]))].slice(0, 15));
console.log('forms:', [...r.matchAll(/<form[^>]*>/g)].map((m) => m[0]).slice(0, 5));
console.log('ajax:', [...new Set([...r.matchAll(/(\/home\/[A-Za-z]+(?:\?[^"'\s]*)?|\/api\/[^"'\s]+)/g)].map((m) => m[1]))].slice(0, 30));
await new Promise((s) => setTimeout(s, 1500));
for (const u of ['https://tickets.golface.com.tw/home/ticketList?page=2', 'https://tickets.golface.com.tw/home/ticketList?p=2']) {
  const b = await (await fetch(u, { headers: H })).text(); const first = (b.match(/\d{4}-\d{2}-\d{2} \([^)]+\) \d{2}:\d{2}/g) || []).slice(0, 3); console.log(u, b.length, first);
  await new Promise((s) => setTimeout(s, 1500));
}
