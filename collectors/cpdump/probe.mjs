// 후보 화면 원문을 로그에 압축해 남깁니다(읽기만). 목록 줄: URL [| POST본문 | 헤더JSON]
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const list = (await readFile(process.argv[2], 'utf8')).split('\n').map((l) => l.trim()).filter((l) => /^http/.test(l));
const last = new Map();
let i = 0; await Promise.all(Array.from({ length: 10 }, async () => { while (i < list.length) {
  const n = i++; const [u, body, h] = list[n].split(' | '); const host = new URL(u).host;
  const at = Math.max(Date.now(), (last.get(host) || 0) + 1500); last.set(host, at); await new Promise((r) => setTimeout(r, at - Date.now()));
  try {
    const r = await fetch(u, { method: body ? 'POST' : 'GET', body: body || undefined, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8', ...(body ? { 'Content-Type': body[0] === '{' ? 'application/json' : 'application/x-www-form-urlencoded' } : {}), ...(h ? JSON.parse(h) : {}) }, signal: AbortSignal.timeout(30000) });
    const t = await r.text(); const b = gzipSync(t.slice(0, 1500000)).toString('base64');
    console.log(`@@${n} ${r.status} ${r.url} ${b}`);
  } catch (e) { console.log(`@@${n} 0 ${u} ${gzipSync(String(e.cause?.code || e.message)).toString('base64')}`); }
} }));
process.exit(0);
