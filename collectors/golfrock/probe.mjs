// 골프락 구조 확인 3: 골프장별 시간 목록(펼침) HTML
const B = 'https://m.golfrock.co.kr';
const ymd = (process.argv[2] || '2026-12-08').replace(/-/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\s+/g, ' ');
async function req(p, form) { await sleep(2000); const r = await fetch(B + '/' + p, form ? { method: 'POST', headers: { ...H, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) } : { headers: H }); const t = await r.text(); console.log(`\n===== ${p} ${form ? JSON.stringify(form).slice(0, 400) : ''} → ${r.status} len=${t.length}`); return t; }
const formOf = (html, name) => { const m = html.match(new RegExp(`<form[^>]*name=["']?${name}["']?[\\s\\S]*?</form>`, 'i')); if (!m) return null; const f = {}; for (const x of m[0].matchAll(/<input[^>]*>/g)) { const n = x[0].match(/name=["']?([\w]+)/); const v = x[0].match(/value=["']([^"']*)/); if (n) f[n[1]] = v ? v[1] : ''; } return f; };
for (const [page, form, more, times] of [['booking.asp', 'booksform', 'booking_more.asp', 'booking_time_list_get.asp'], ['join_new_sub.asp', 'tranForm', 'join_new_more.asp', 'join_time_list_get.asp']]) {
  const h = await req(page);
  const f = formOf(h, form); console.log('FORM', form, JSON.stringify(f));
  const mi = h.indexOf(more); console.log('MORE CALL', h.slice(Math.max(0, mi - 1200), mi + 400).replace(/\s+/g, ' '));
  const ti = h.indexOf(times); console.log('TIMES CALL', h.slice(Math.max(0, ti - 400), ti + 600).replace(/\s+/g, ' '));
  const list = await req(`${more}?cond_area=000&cond_date=${ymd}&cond_am_yn=Y&cond_pm_yn=Y&cond_night_yn=Y&cond_sort=0&page=1`);
  console.log('LIST', strip(list).slice(0, 1500));
  const codes = [...list.matchAll(/data-value="(\d+)"/g)].map((m) => m[1]).slice(0, 2);
  console.log('CODES', codes);
  for (const c of codes) { const t = await req(times, { ...(f || {}), club_code_str: c, cond_date: ymd }); console.log('TIMES', t.slice(0, 3500)); }
}
