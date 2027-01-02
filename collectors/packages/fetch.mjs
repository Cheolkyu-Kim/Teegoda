// 골프 패키지 목록 수집(원가계산기 알파 전용, 2026-12-23 사용자 요청: "노출할 수 있는 패키지 상품을 나라별로").
// 1차 업체: 한진관광(목록 API), 노랑풍선·골프투어로(나라별 목록 화면), 하나투어(해외골프 화면).
// 원칙: robots 를 지키고 로그인·캡차·차단은 우회하지 않아요. 상품명·1인 최저 출발가·박/일·나라·상품 주소만 모으고,
//       사진·설명 글은 가져오지 않아요(약관의 '영리 목적 복제·배포 금지' 때문). 업체마다 실패해도 나머지는 계속해요.
// 사용: node collectors/packages/fetch.mjs <출력 json>
import { writeFileSync } from 'node:fs';
import { parseLocalFees, roundsOf } from './localfee.mjs';
import { chromium } from 'playwright';
const OUT = process.argv[2] || 'packages.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const won = (s) => { const m = String(s || '').match(/(\d{1,3}(?:,\d{3}){1,2})\s*원/); return m ? +m[1].replace(/,/g, '') : null; };
// 박 수는 상품명에 'N박'이 있을 때만 써요('5일'만으로 박 수를 짐작하지 않아요: 밤 비행기 여부에 따라 달라서). '1일 18홀'은 일정 일수가 아니에요.
const nd = (t) => { const n = t.match(/(\d+)\s*박/); const d = t.match(/(\d+)(?:\s*[,/~]\s*\d+)?\s*일(?![본정])(?!\s*\/?\s*(?:18|27|36|무제한))/); return { nights: n ? +n[1] : null, days: d && +d[1] > 2 ? +d[1] : null }; };
// 업체 메뉴 이름 → 티고다 국가 이름. 모르는 이름은 그대로 두고 '기타'로 묶어요.
const COUNTRY = [[/일본|오키나와|후쿠오카|가고시마|미야자키|오사카|도쿄|홋카이도|규슈|시즈오카|구마모토|나가사키|미야코|우베|도쿠시마|히로시마|오이타|벳푸|고베|시라하마|다카마츠|마쓰야마|니가타|아오모리|센다이|나고야|사가|기타큐슈|요나고|돗토리|이시가키|삿포로|하코다테/, '일본'], [/태국|파타야|방콕|치앙마이|후아힌|푸켓|우돈타니|카오야이|칸차나부리|나콘|치앙라이|촌부리/, '태국'], [/베트남|다낭|하노이|나트랑|호치민|푸꾸옥|달랏|판티엣|하롱|하이퐁|캄란/, '베트남'], [/필리핀|클락|마닐라|세부|보홀/, '필리핀'],
  [/말레이|코타키나발루|조호르|브루나이|쿠알라룸푸르|랑카위|페낭|말라카|사바/, '말레이시아'], [/인도네시아|발리|바탐|빈탄|싱가포르|마나도|롬복|자카르타|족자/, '인도네시아·싱가포르'], [/라오스|비엔티안|방비엥|루앙프라방/, '라오스'], [/캄보디아|씨엠립|프놈펜/, '캄보디아'], [/대만|타이베이|타이중|가오슝|화롄|타이난/, '대만'],
  [/중국|하이난|해남|샤먼|하문|칭다오|청도|연태|웨이하이|위해|상해|광저우|심천|쿤밍|곤명|대련|홍콩|마카오|몽골|푸저우|복주|하이커우|해구|산야|삼아|계림|구이린|장가계|천진|텐진|심양|선양|하얼빈|백두산|연길|옌지|석가장|상하이|베이징|북경/, '중국·홍콩·마카오'], [/괌|사이판/, '괌·사이판'], [/하와이|미주|미국|캐나다/, '하와이·미주'], [/호주|뉴질랜드/, '호주·뉴질랜드'], [/유럽|영국|스코틀랜드|프랑스|스위스|스페인|포르투갈|튀르키예|터키|이집트|아이슬란드|두바이/, '유럽·중동']];
// 상품명에서 먼저 찾고, 없으면 여행사 분류. 분류가 '말레이시아·인도네시아'처럼 두 나라를 묶으면 어느 쪽인지 모르니 '기타'(마나도가 말레이시아로 잘못 들어간 일, 2026-12-24).
const countryOf = (title, ...cats) => { for (const [re, c] of COUNTRY) if (re.test(title || '')) return c; for (const s of cats) { const hit = COUNTRY.filter(([re]) => re.test(s || '')); if (hit.length === 1) return hit[0][1]; } return '기타'; };
const SKIP = /국내|파크골프|참관|제주/;
const items = []; const log = {};
const add = (seller, x) => { if (!x.title || !x.url) return; if (SKIP.test(x.cat || '') || /골프대회\s*참관|파크골프/.test(x.title)) return; items.push({ seller, ...nd(x.title), ...x, title: x.title.replace(/\s+/g, ' ').trim().slice(0, 140), country: x.country || countryOf(x.title, x.cat), rounds: roundsOf(x.title) }); };

const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1800 } });
const ONLY = process.env.PKG_ONLY || '';
async function seller(name, fn) { if (ONLY && !ONLY.split(',').includes(name)) return; const t0 = Date.now(); const n0 = items.length; try { await fn(); log[name] = { ok: true, n: items.length - n0 }; } catch (e) { log[name] = { ok: false, n: items.length - n0, err: String(e.message).slice(0, 160) }; } console.log(name, JSON.stringify(log[name]), `${Math.round((Date.now() - t0) / 1000)}초`); }

await seller('한진관광', async () => {
  const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(3000);
  const menu = await pg.evaluate(async () => (await fetch('/api/v1/main/gnb-menu/1000000010?0=1&1=0&2=0&3=0&4=0&5=0&6=0&7=0&8=1&9=0')).json());
  const flat = []; const walk = (n) => { for (const c of n || []) { flat.push(c); walk(c.children); } }; walk(menu.gnbMenuListVoList);
  // 깊은 메뉴(나라·지역)부터 읽어 상품마다 가장 구체적인 나라를 붙여요.
  const golf = flat.filter((c) => /패키지여행 >\s*골프/.test(c.dspCtgPath || '') && !/참관/.test(c.dspCtgPath)).sort((a, z) => z.dspCtgPath.split('>').length - a.dspCtgPath.split('>').length);
  const seen = new Set(); const d0 = new Date(Date.now() + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  for (const c of golf) {
    for (let start = 0; start < 400; start += 100) {
      const j = await pg.evaluate(async ([no, st, d]) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: d, endDate: '20281231', siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 100, start: st, ptnNo: '' }) })).json(), [c.dspCtgNo, start, d0]);
      const g = j.goodsList || [];
      // 상세 화면은 출발일 번호(evtNo)가 있어야 열려요. 없으면 첫 화면으로 돌아가요.
      for (const x of g) { if (seen.has(x.gdsNo) || !x.evtNo) continue; seen.add(x.gdsNo);
        add('한진관광', { id: x.gdsNo, title: x.gdsNm, url: `https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=${encodeURIComponent(x.gdsNo)}` + (x.evtNo ? `&evtNo=${encodeURIComponent(x.evtNo)}` : ''), price: x.gdsMinPrice > 0 ? x.gdsMinPrice : null, nights: +x.trPrdLodgNody || null, days: +x.trPrdNody || null, cat: c.dspCtgPath.split('골프').pop(), region: c.dspCtgPath.split('>').pop().trim() }); }
      if (g.length < 100) break; await pg.waitForTimeout(400);
    }
    await pg.waitForTimeout(300);
  }
  // 출발월별 최저가: 같은 목록 API에 그 달의 시작·끝 날짜를 넣으면 그 달에 출발하는 상품과 그 달 최저가가 와요(2026-12-24 확인).
  // 이번 달부터 6개월. 그 달에 출발일이 없는 상품은 months 에 그 달이 없어요.
  const byId = new Map(items.filter((x) => x.seller === '한진관광').map((x) => [x.id, x]));
  const now = new Date(Date.now() + 9 * 3600e3);
  for (let k = 0; k < 6; k++) {
    const m0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)), m1 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k + 1, 0));
    const ym = m0.toISOString().slice(0, 7), s0 = k === 0 ? d0 : m0.toISOString().slice(0, 10).replace(/-/g, ''), s1 = m1.toISOString().slice(0, 10).replace(/-/g, '');
    for (const c of golf) {
      for (let start = 0; start < 400; start += 100) {
        let g = [];
        try { g = (await pg.evaluate(async ([no, st, a, z]) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: a, endDate: z, siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 100, start: st, ptnNo: '' }) })).json(), [c.dspCtgNo, start, s0, s1])).goodsList || []; } catch { break; }
        for (const x of g) { const it = byId.get(x.gdsNo); if (it && x.gdsMinPrice > 0) { it.months ||= {}; if (!it.months[ym] || x.gdsMinPrice < it.months[ym]) it.months[ym] = x.gdsMinPrice; } }
        if (g.length < 100) break; await pg.waitForTimeout(300);
      }
      await pg.waitForTimeout(200);
    }
  }
  await pg.close();
});

await seller('노랑풍선', async () => {
  const pg = await ctx.newPage(); await pg.goto('https://www.ybtour.co.kr/submain/pkg/AH00000', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(5000);
  const menus = [...new Map((await pg.$$eval('a', (as) => as.map((a) => [a.href, a.innerText.trim()]))).filter(([h]) => /localList\?menu=GLF&dspSid=AH/.test(h) && !/goodsCd/.test(h))).entries()];
  const seen = new Set();
  for (const [h, label] of menus) {
    if (SKIP.test(label)) continue;
    await pg.goto(h, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(6000);
    for (let i = 0; i < 6; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(900); }
    // 목록 카드: <a href="#" data-tag-goods-cd="ATG1150"> 안에 h3 상품명과 가격이 있어요.
    const cards = await pg.$$eval('a[data-tag-goods-cd]', (as) => as.map((a) => { const li = a.closest('li') || a; return [a.getAttribute('data-tag-goods-cd'), (li.querySelector('h3') || {}).textContent || a.getAttribute('aria-label') || '', li.innerText]; }));
    for (const [id, t, card] of cards) { if (!id || seen.has(id)) continue; seen.add(id);
      add('노랑풍선', { id, title: t.replace(/\s*출발일보기$/, ''), url: `https://prdt.ybtour.co.kr/product/detailPackage?menu=GLF&goodsCd=${id}`, price: won(card), cat: label, region: label }); }
    await pg.waitForTimeout(500);
  }
  await pg.close();
});

await seller('골프투어로', async () => {
  const pg = await ctx.newPage(); const seen = new Set();
  for (const [c, label] of [['GF06', '태국'], ['GF08', '베트남'], ['GF07', '필리핀'], ['GF03', '일본'], ['GF02', '중국'], ['GF04', '동남아/기타']]) {
    for (let page = 1; page <= 5; page++) {
      await pg.goto(`https://www.golftouro.com/mall/?mode=list&topcode=A&category=${c}${page > 1 ? `&page=${page}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(2500);
      const cards = await pg.$$eval('a', (as) => as.filter((a) => /mode=view/.test(a.href) && /kcode=GF/.test(a.href) && /category=GF/.test(a.href)).map((a) => { let el = a; for (let i = 0; i < 9 && el.parentElement && !/\d,\d{3}\s*원/.test(el.innerText); i++) el = el.parentElement; return [a.href, a.innerText.trim(), el.innerText.trim()]; }));
      let fresh = 0;
      for (const [href, t, card] of cards) { const id = (href.match(/kcode=([^&]+)/) || [])[1]; if (!id || seen.has(id) || t.length < 6) continue; seen.add(id); fresh++;
        const title = t.split('\n').find((l) => /\[/.test(l)) || t.split('\n')[0];
        add('골프투어로', { id, title, url: `https://www.golftouro.com/mall/index.html?mode=view&topcode=A&category=${(href.match(/category=([^&]+)/) || [])[1]}&kcode=${id}`, price: won(card), cat: label + ' ' + (title.match(/^\[([^\]]+)\]/) || [])[1], region: (title.match(/^\[([^\]]+)\]/) || [])[1] || label }); }
      const more = await pg.$$eval('a', (as, p) => as.some((a) => new RegExp(`page=${p + 1}(?!\\d)`).test(a.href)), page);
      if (!more || !fresh) break;
    }
  }
  await pg.close();
});

// 참좋은여행: 골프 메뉴 나라별 목록 데이터(사이트가 목록 화면에서 부르는 것과 같은 요청). robots 허용(/Temporary/만 막음).
await seller('참좋은여행', async () => {
  const pg = await ctx.newPage(); await pg.goto('https://www.verygoodtour.com/Home/SubMain?MenuCode=1200201', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(2500);
  const MENU = [['120020101', '중국'], ['120020102', '태국'], ['120020103', '베트남'], ['120020104', '필리핀'], ['120020105', '말레이시아·인도네시아'], ['120020106', '괌·사이판·호주'], ['120020107', '미국·하와이·캐나다'], ['120020109', '일본'], ['120020113', '유럽']];
  const seen = new Set();
  for (const [mc, label] of MENU) {
    for (let p = 1; p <= 5; p++) {
      const j = await pg.evaluate(async ([mc, p]) => (await fetch(`/Product/GetPackageList?pageIndex=${p}&pageSize=50`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' }, body: `keyword=&menuCode=${mc}&regionCode=&orderby=1&CfmYN=&depdate=&weekday=&day=&price=` })).json(), [mc, p]);
      const L = j.packageList || [];
      for (const x of L) { if (!x.masterCode || seen.has(x.masterCode)) continue; seen.add(x.masterCode);
        const code = x.deptProcode || x.proCode; if (!code) continue;
        const nd2 = String(x.tourNightDay || '').match(/(\d+)\s*박\s*(\d+)\s*일/);
        add('참좋은여행', { id: x.masterCode, title: x.masterName, url: `https://www.verygoodtour.com/Product/PackageDetail?ProCode=${encodeURIComponent(code)}&PriceSeq=1`, price: x.lowPrice > 0 ? x.lowPrice : null, nights: nd2 ? +nd2[1] : null, days: nd2 ? +nd2[2] : null, cat: label, country: countryOf(x.masterName, label) }); }
      if (L.length < 50) break; await pg.waitForTimeout(400);
    }
  }
  await pg.close();
});

// 온라인투어: 골프 화면(/tour/w/main/golf)에 걸린 상품만 있어요(골프 전용 목록이 따로 없음). robots: 일반 수집기 제한 없음.
await seller('온라인투어', async () => {
  const pg = await ctx.newPage(); await pg.goto('https://www.onlinetour.co.kr/tour/w/main/golf', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(3000);
  for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 2500); await pg.waitForTimeout(800); }
  const cards = await pg.evaluate(() => [...document.querySelectorAll('[onclick*="tourClick"]')].map((el) => [el.getAttribute('onclick'), el.innerText]));
  const seen = new Set();
  for (const [oc, t] of cards) { const path = (oc.match(/tourClick\('([^']+)'\)/) || [])[1]; if (!path || !/goods\/view|event\/view/.test(path)) continue;
    const id = (path.match(/(?:goodCode|eventCode)=([A-Z0-9]+)/) || [])[1]; if (!id || seen.has(id)) continue;
    const lines = String(t).split('\n').map((l) => l.trim()).filter(Boolean); const title = lines.find((l) => /\[/.test(l) && /골프/.test(l)) || lines.find((l) => /골프/.test(l)); if (!title) continue; seen.add(id);
    // 카드에 원래 가격과 할인 가격이 함께 있으면 실제로 내는 낮은 가격만 써요.
    const ps = [...String(t).matchAll(/(\d{1,3}(?:,\d{3}){1,2})\s*원/g)].map((m) => +m[1].replace(/,/g, '')); const dep = (String(t).match(/(\d{2}\/\d{2})\s*출발/) || [])[1];
    add('온라인투어', { id, title: title.replace(/^\d{2}\/\d{2}\s*출발\s*/, ''), url: 'https://www.onlinetour.co.kr' + path, price: ps.length ? Math.min(...ps) : null, cat: dep ? dep + ' 출발' : '' }); }
  await pg.close();
});

await seller('하나투어', async () => {
  // 해외골프 화면은 상품 카드를 눌러야 주소가 생겨요. 나라 탭마다 카드 글자와, 누르면 열리는 대표상품 주소를 모아요.
  const pg = await ctx.newPage(); await pg.goto('https://www.hanatour.com/package/international-golf', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(8000);
  const seen = new Set();
  const tabs = await pg.$$eval('a,button,li', (es) => [...new Set(es.map((e) => e.innerText.trim()).filter((t) => /^(일본|대만|태국|필리핀|베트남|말레이시아\/브루나이|인도네시아|라오스|캄보디아|중국\/홍콩\/중앙아시아|괌|사이판)$/.test(t)))]);
  // 나라 탭을 눌러도 목록이 바뀌지 않아서(2026-12-23 확인) 첫 화면 목록만 읽고, 나라는 상품명으로 정해요.
  for (const tab of tabs.slice(0, 1)) {
    await pg.goto('https://www.hanatour.com/package/international-golf', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(6000);
    await pg.locator(`text="${tab}"`).first().click({ force: true }).catch(() => {}); await pg.waitForTimeout(4000);
    const n = await pg.evaluate(() => { const els = [...document.querySelectorAll('strong,p,span,div')].filter((e) => e.children.length === 0 && /골프\s*\d+(,\d+)?일/.test(e.textContent) && e.textContent.length < 120); window.__tg = els; return els.length; });
    for (let i = 0; i < Math.min(n, 90); i++) {
      const info = await pg.evaluate((k) => { const e = window.__tg[k]; let c = e; for (let j = 0; j < 6 && c.parentElement && !/\d원/.test(c.innerText); j++) c = c.parentElement; return [e.textContent.trim(), c.innerText]; }, i);
      if (seen.has(info[0])) continue;
      const before = pg.url();
      const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 6000 }).catch(() => null), pg.evaluate((k) => window.__tg[k].click(), i).catch(() => {})]);
      await pg.waitForTimeout(2500);
      const url = np ? np.url() : pg.url();
      if (np) await np.close();
      if (url !== before && /hanatour\.com\/(package|trp)/.test(url)) { seen.add(info[0]); add('하나투어', { id: (url.match(/(?:rprsProdCds|pkgCd)=([^&]+)/) || [])[1] || info[0], title: info[0], url, price: won(info[1]), cat: '', country: countryOf(info[0]) }); }
      if (!np && pg.url() !== before) { await pg.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {}); await pg.waitForTimeout(4000); await pg.locator(`text="${tab}"`).first().click({ force: true }).catch(() => {}); await pg.waitForTimeout(3000); await pg.evaluate(() => { window.__tg = [...document.querySelectorAll('strong,p,span,div')].filter((e) => e.children.length === 0 && /골프\s*\d+(,\d+)?일/.test(e.textContent) && e.textContent.length < 120); }); }
    }
  }
  await pg.close();
});
// 상품 상세의 '불포함' 사항에서 현지 지불 골프 비용을 읽어요(5개 화면 동시에, 상품당 1번).
// 하나투어 주소는 대표상품 목록 화면이라 불포함 내역이 없어요. '상세일정보기'를 눌러 맨 위(출발확정순) 출발일의 상품 화면을 읽어요(2027-01-02 확인, robots 허용).
if (process.env.PKG_FEES !== '0') {
  const t0 = Date.now(); const todo = items.slice(); let i = 0, ok = 0;
  // 한진관광 상세는 내용을 늦게 그려요. 'networkidle'은 광고 스크립트 때문에 자주 시간 초과라, 화면이 뜬 뒤 '불포함' 글자가 나올 때까지(최대 12초) 기다려요.
  // 못 읽은 상품은 시간이 남으면 한 번 더 시도해요.
  const read = async (pg, x) => {
    await pg.goto(x.url, { waitUntil: 'domcontentloaded', timeout: 40e3 });
    if (x.seller === '하나투어') { await pg.waitForTimeout(6000); const l = pg.locator('text=상세일정보기').first();
      if (await l.count().catch(() => 0)) { const [np] = await Promise.all([pg.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), l.click({ timeout: 5000 }).catch(() => {})]);
        const p2 = np || pg; await p2.waitForFunction(() => /불\s*포\s*함/.test(document.body.innerText), null, { timeout: 15e3 }).catch(() => {});
        if (np) { const t2 = await np.evaluate(() => document.body.innerText).catch(() => ''); x.durl = np.url(); await np.close(); return readText(x, t2); }
        x.durl = pg.url(); } }
    if (x.seller === '한진관광') await pg.waitForFunction(() => /불\s*포\s*함/.test(document.body.innerText), null, { timeout: 12e3 }).catch(() => {});
    await pg.waitForTimeout(1500);
    // 골프투어로는 '일정 · 골프장 · 숙박 호텔 자세히 보기'를 눌러야 일차별 일정이 글로 보여요(2027-01-01 확인).
    if (x.seller === '골프투어로') { const more = pg.locator('text=일정 · 골프장 · 숙박 호텔 자세히 보기').first();
      if (await more.count().catch(() => 0)) { await more.click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(1200); } }
    // 2027-01-02 사용자: 여행사 화면의 호텔 정보(영문 이름·주소)로 어느 지점인지 정해요.
    //  - 한진관광: 일정표 호텔 버튼에 '한글(English)'과 별 개수가 있어요.
    //  - 노랑풍선: 일정표 '숙소' 칸의 링크를 누르면 숙소 창에 '한글 (ENGLISH)'와 주소가 떠요.
    try {
      if (x.seller === '한진관광') x.hotelInfo = await pg.evaluate(() => { const seen = new Set(); return [...document.querySelectorAll('button.text--size-16')].filter((e) => !e.classList.contains('text--bold')).map((e) => { const t = (e.innerText || '').trim(); const m = t.match(/^(.+?)\s*\(([A-Za-z][^)]*)\)\s*$/); if (!m || seen.has(t)) return null; seen.add(t); const ic = [...e.querySelectorAll('.hotel-info-star i')].map((i) => i.className).filter((c) => /star/.test(c) && !/gray|empty|off/.test(c)); const st = ic.reduce((a, c) => a + (/half/.test(c) ? 0.5 : 1), 0); /* 2027-01-02: 별은 버튼 안 .hotel-info-star 아이콘 개수 */ return { ko: m[1].trim(), en: m[2].trim(), stars: st || null }; }).filter(Boolean).slice(0, 4); });
      if (x.seller === '노랑풍선') { const info = []; const links = await pg.$$('a[href="#"]');
        for (const a of links) { if (info.length >= 3) break; const ok = await a.evaluate((e) => { const t = (e.innerText || '').trim(); const box = e.closest('div'); const prev = box && box.previousElementSibling; return t.length > 1 && t.length < 60 && !!prev && /^\s*숙소\s*$/.test(prev.innerText || '') && t; }).catch(() => false);
          if (!ok || info.some((i) => i.raw === ok)) continue;
          await a.click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(1200);
          const d = await pg.evaluate(() => { const t = document.body.innerText; const k = t.lastIndexOf('숙소\n닫기'); if (k < 0) return null; const w = t.slice(k, k + 1500); const nm = (w.match(/\n\s*([^\n]+?)\s*\(\s*([A-Za-z][^)]*?)\s*\)\s*\n/) || []); const ad = (w.match(/주소\s*\t?\s*([^\n]+)/) || [])[1]; return nm[2] ? { ko: nm[1].trim(), en: nm[2].trim(), addr: ad ? ad.trim().slice(0, 160) : null } : null; });
          if (d) info.push({ ...d, raw: ok });
          await pg.keyboard.press('Escape').catch(() => {}); const c = await pg.$('text=닫기'); if (c) await c.click({ timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(300); }
        x.hotelInfo = info.map(({ raw, ...r }) => r); }
    } catch {}
    const t = await pg.evaluate(() => document.body.innerText);
    return readText(x, t);
  };
  const readText = (x, t) => {
    const f = parseLocalFees(t); if (f) { x.fees = f.fees; ok++; }
    const k = t.indexOf(x.title.slice(0, 12)); x.rounds = roundsOf(x.title, k >= 0 ? t.slice(k, k + 20000) : '') || x.rounds;
    // 상품 설명 첫머리(골프장 이름 찾기용, 직접 예약 계산에서 씀). 나라를 못 정한 상품은 설명으로 한 번 더.
    // 2027-01-01 사용자: 골프장은 전부 표기. 골프장 목록이 설명 뒤쪽에 있는 상품이 있어 상세 글 전체(최대 20000자)를 봐요.
    x.txt = k >= 0 ? t.slice(k, k + 20000) : t.slice(0, 20000);
    if (x.country === '기타' && k >= 0) x.country = countryOf(t.slice(k, k + 1500));
    // 목록 제목에 'N박'이 없으면(예: '[파타야5일]') 상세 첫머리의 'N박 M일'로 채워요.
    if (!x.nights && k >= 0) { const m = t.slice(k, k + 1500).match(/(\d{1,2})\s*박\s*(\d{1,2})\s*일/); if (m && +m[2] > +m[1]) { x.nights = +m[1]; x.days = +m[2]; } }
    return !!f;
  };
  const again = [];
  const worker = (list) => async () => { const pg = await ctx.newPage();
    while (list.length && Date.now() - t0 < 30 * 60e3) { const x = list.shift();
      let done = false; try { done = await read(pg, x); } catch {} if (!done && list === todo2) again.push(x); }
    await pg.close(); };
  const todo2 = todo.slice();
  await Promise.all([1, 2, 3, 4, 5].map(() => worker(todo2)()));
  const n1 = ok; await Promise.all([1, 2, 3, 4, 5].map(() => worker(again)()));
  console.log('현지 비용 다시 시도', again.length + '개 남음', '추가로 읽음', ok - n1);
  console.log('현지 비용', `${ok}/${todo.length} 불포함 사항 읽음`, Math.round((Date.now() - t0) / 1000) + '초');
  // 판매처별로 상세 글을 읽은 수(2027-01-02: 한진관광 상세가 한 번에 거의 빠진 적이 있어 확인용).
  console.log('상세 글 읽음', JSON.stringify(todo.reduce((a, x) => { const k = x.seller; a[k] ||= [0, 0, 0]; a[k][2]++; if ((x.txt || '').length > 500) a[k][0]++; if (x.hotelInfo && x.hotelInfo.length) a[k][3] = (a[k][3] || 0) + 1; if (x.fees) a[k][1]++; return a; }, {})), '[글, 불포함, 전체, 호텔 영문]');
}
await b.close();
const out = { builtAt: new Date().toISOString(), sellers: log, items };
writeFileSync(OUT, JSON.stringify(out));
const byC = {}; for (const x of items) byC[x.country] = (byC[x.country] || 0) + 1;
console.log('합계', items.length, JSON.stringify(byC), '가격 없음', items.filter((x) => !x.price).length);
