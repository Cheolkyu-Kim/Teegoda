// 원가계산기 알파 빌드: 공개 사이트(data 브랜치)에는 넣지 않고, 실시간 서버의 비밀 주소로만 올립니다(2026-12-23 사용자 요청).
// 사용: node scripts/build-calc-alpha.mjs <출력 폴더> <real-*.json ...>
// - 방문 분석(GA4·Clarity) 스크립트와 canonical·og 주소를 빼고, 검색 노출 금지(noindex)를 넣어요. 주소가 바깥에 남지 않게 하려는 것.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildCalcPage } from './calc-page.mjs';
import { page } from './seo-pages.mjs';
const [out, ...files] = process.argv.slice(2);
// 2027-01-02: 120일치를 한꺼번에 들고 있으면 메모리가 모자라서, 계산기에 필요한 것(한국 밖 골프장 가격)만 남겨요.
const days = files.sort().map((f) => { const d = JSON.parse(readFileSync(f, 'utf8')); return { date: d.date, fx: d.fx, courses: (d.courses || []).filter((c) => c.country !== 'KR' && c.offers?.length) }; });
const alphaPage = (o) => page(o)
  .replace(/<script>(?:(?!<\/script>)[\s\S])*?(?:googletagmanager|gtag|clarity)[\s\S]*?<\/script>/gi, '')
  .replace(/<script[^>]+googletagmanager[^>]*><\/script>/gi, '')
  .replace(/<link rel="canonical"[^>]*>/, '')
  .replace(/<meta property="og:url"[^>]*>/, '')
  .replace('<head>', '<head><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">');
await buildCalcPage(days, out, 'https://teegoda.com/', alphaPage);
// 알파에서만: 계산기 위에 '패키지 모아보기' 링크.
{ const f = `${out}/calc/index.html`; const h = readFileSync(f, 'utf8').replace('<main class="w">', '<main class="w"><p class="msg"><a href="./list.html">골프 패키지 모아보기 (나라별) →</a></p>'); writeFileSync(f, h); }
const html = readFileSync(`${out}/calc/index.html`, 'utf8');
if (/googletagmanager|clarity\.ms|gtag\(/i.test(html)) { console.error('분석 스크립트가 남았어요'); process.exit(1); }
console.log(`알파 계산기 빌드: ${days.length}일치`);
