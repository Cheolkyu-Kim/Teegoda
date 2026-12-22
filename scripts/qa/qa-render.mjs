#!/usr/bin/env node
// 사이트 화면 자동 점검 (QA): 실제 브라우저로 주요 화면을 열어 보고 깨짐·오류를 찾습니다.
//   node scripts/qa/qa-render.mjs http://localhost:8080/ --out qa-render.md --shots qa-shots [--date 2026-12-12] [--strict]
// 모바일(375px)과 PC(1280px), 국가별 결과, 상세 표, 다른 언어(영어·일본어·중국어) 화면을 봅니다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

const args = process.argv.slice(2);
const base = (args.find(a => !a.startsWith('--')) || 'http://localhost:8080/').replace(/\/?$/, '/');
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const OUT = opt('--out'), SHOTS = opt('--shots'), STRICT = args.includes('--strict');
const PUBLIC = process.env.QA_SITE || 'https://teegoda.com/';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const CTRY = { KR: '대한민국', JP: '일본', TH: '태국', VN: '베트남', PH: '필리핀', MY: '말레이시아', ID: '인도네시아', CN: '중국', TW: '대만', AU: '호주', US: '미국', GU: '괌', NZ: '뉴질랜드', SG: '싱가포르', KH: '캄보디아', LA: '라오스', AE: '아랍에미리트', MU: '모리셔스', OM: '오만', LK: '스리랑카' };
const issues = [];
const add = (level, where, text, shot) => issues.push({ level, where, text, shot });

const b = await chromium.launch();
// 날짜: 지정 없으면 사이트 날짜 목록의 3번째(주말 가까운 날)
let date = opt('--date');
{
  const ctx = await b.newContext(); const p = await ctx.newPage();
  const r = await p.goto(base + 'days/index.json').catch(() => null);
  if (!r || !r.ok()) { add('치명', '사이트', `날짜 목록(days/index.json)을 못 읽어요 (${r ? r.status() : '접속 실패'})`); }
  else { const j = await r.json(); const days = j.days || []; if (!date) date = (days[2] || days[0] || {}).date; if (!days.length) add('치명', '사이트', '날짜 목록이 비어 있어요'); }
  await ctx.close();
}

const date2 = date ? new Date(Date.parse(date + 'T00:00:00Z') + 6 * 864e5).toISOString().slice(0, 10) : null;
const noise = t => /ERR_TUNNEL|ERR_NAME|ERR_CONNECTION|ERR_BLOCKED|ERR_CERT|404|net::|favicon|googletagmanager|fonts\.g/.test(t);

async function check(ctx, tag, name, hash, { open = false, lang = 'ko' } = {}) {
  const p = await ctx.newPage();
  // 점검용 컨테이너처럼 바깥 인터넷이 막힌 곳에서는 외부 글꼴·사진을 기다리지 않게 QA_BLOCK_EXT=1 로 끊습니다.
  if (process.env.QA_BLOCK_EXT) await p.route(u => !u.href.startsWith(base), r => r.abort());
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !noise(m.text())) errs.push(m.text()); });
  const t0 = Date.now();
  await p.goto(base + hash, { waitUntil: 'domcontentloaded' }).catch(e => errs.push('열기 실패: ' + e.message));
  await p.waitForSelector('#list .card, #list .empty', { timeout: 20000, state: hash ? 'visible' : 'attached' }).catch(() => {});
  await p.waitForTimeout(800);
  const ms = Date.now() - t0;
  if (open) { await p.click('#list .card .opener').catch(() => {}); await p.waitForTimeout(600); }
  const where = `${tag} · ${name}`;
  const shot = SHOTS ? path.join(SHOTS, `${tag}-${name}.png`.replace(/[^\w.\-가-힣]/g, '_')) : null;
  const r = await p.evaluate(({ lang }) => {
    const W = document.documentElement.clientWidth;
    const vis = e => { const s = getComputedStyle(e); const rc = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && rc.width > 0 && rc.height > 0; };
    const over = [];
    document.querySelectorAll('body *').forEach(e => {
      if (!vis(e)) return; const rc = e.getBoundingClientRect();
      if (rc.right > W + 2 && getComputedStyle(e).position !== 'fixed' && !e.closest('.rtab,.dtab,.slots table,[style*="overflow"]')) {
        let sc = e.parentElement, clipped = false; while (sc) { const o = getComputedStyle(sc).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { clipped = true; break; } sc = sc.parentElement; }
        if (!clipped) over.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ` (${Math.round(rc.right - W)}px)`);
      }
    });
    const cards = [...document.querySelectorAll('#list .card')].slice(0, 30).map(c => ({
      name: c.querySelector('h4')?.childNodes[0]?.textContent?.trim() || '',
      loc: c.querySelector('.loc')?.innerText?.trim() || '',
      big: c.querySelector('.big')?.innerText?.trim() || '',
      lbl: [...c.querySelectorAll('.low small, .rsum')].map(x => x.innerText).join(' '),
      img: !!c.querySelector('.thumb img'),
      text: c.innerText,
    }));
    // 글자끼리 겹침: 카드 안 글자 조각(텍스트 줄)끼리 사각형이 겹치면 보고합니다.
    const overlaps = [];
    for (const card of [...document.querySelectorAll('#list .card')].slice(0, 12)) {
      const rects = [];
      const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      let t; while ((t = tw.nextNode())) {
        if (!t.textContent.trim() || !vis(t.parentElement)) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        for (const r of rg.getClientRects()) if (r.width > 4 && r.height > 4) rects.push({ r, el: t.parentElement, s: t.textContent.trim().slice(0, 20) });
      }
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ix > 6 && iy > Math.min(a.r.height, b.r.height) * 0.4) { overlaps.push(`"${a.s}" ↔ "${b.s}"`); break; }
      }
    }
    // 검색창: 글자가 긴 언어에서 날짜 칸 글자가 칸을 넘어 검색 버튼과 겹치던 문제(2026-12-22 영어 PC 화면)
    const tight = [...document.querySelectorAll('.search .f, .search .go, .search .dmode, .search .dmode button')].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 1).map(e => `${e.className || e.textContent.trim()} (${e.scrollWidth}/${e.clientWidth}px)`).slice(0, 4);
    const body = document.body.innerText;
    // 화면 글자 중 겉으로 보이는 이상한 값
    const bad = (body.match(/\b(undefined|NaN|null|\[object Object\])\b/g) || []).slice(0, 5);
    // 언어 섞임: 한국어 화면에 일본어 가나, 다른 언어 화면에 한글
    const kana = lang === 'ko' ? [...document.querySelectorAll('#list .card h4, #list .card .loc, #list .card .feats, .rhead, header')].map(e => e.innerText).filter(t => /[぀-ヿ]/.test(t)).slice(0, 5) : [];
    const hangul = lang !== 'ko' ? [...document.querySelectorAll('body *')].filter(e => (vis(e) || e.tagName === 'OPTION') && ![...e.childNodes].every(n => n.nodeType !== 3 || !/[가-힣]{2,}/.test(n.textContent)) && /[가-힣]{2,}/.test(e.textContent) && !e.closest('.ja, .langsel')).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim().slice(0, 40)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 12) : [];
    const empties = [...document.querySelectorAll('section, .sec, .box, .rec, .card')].filter(e => vis(e) && e.getBoundingClientRect().height > 40 && !e.innerText.trim() && !e.querySelector('img,svg,canvas,iframe')).length;
    const tables = [...document.querySelectorAll('.rtab, .dtab, .slots')].filter(vis).map(t => ({ sw: t.scrollWidth, cw: t.clientWidth }));
    return { tight, overlaps: [...new Set(overlaps)].slice(0, 6), W, sw: document.documentElement.scrollWidth, over: over.slice(0, 6), cards, nCards: document.querySelectorAll('#list .card').length, empty: !!document.querySelector('#list .empty'), bad, kana, hangul, empties, tables, head: document.querySelector('#ssum')?.innerText?.replace(/\s+/g, ' ') || '' };
  }, { lang });
  if (shot) await p.screenshot({ path: shot });
  // 시간 칸의 '○○ 외 N곳'이 그 골프장의 실제 예약처 수보다 많으면 안 돼요(2026-12-08 선 밸리: 예약처 1곳인데 '골프세이버스 외 1개').
  if (open) {
    const bad = await p.evaluate(async () => {
      const out = [];
      const cards = [...document.querySelectorAll('#list .card')].slice(0, 15);
      for (const c of cards) {
        const op = c.querySelector('.opener'); if (op && !c.querySelector('.slot')) { op.click(); await new Promise(r => setTimeout(r, 120)); }
        let K = null;
        try { const id = c.dataset.id; const co = DAYS.map(d => d.courses && d.courses.find(x => x.id === id)).find(Boolean); if (co) K = new Set(co.offers.map(o => brandOf(o.site))).size; } catch { /* 페이지 변수 없음 */ }
        if (K == null) { // 페이지 변수를 못 읽으면 카드에 보이는 예약처 목록으로 셉니다(목록이 없으면 1곳).
          const names = [...c.querySelectorAll('.sitel .pr > span:first-child, .kcol .pr > span:first-child')].map(e => (e.childNodes[0]?.textContent || '').trim().replace(/\s*(조인|양도)$/, '')).filter(Boolean);
          K = names.length ? new Set(names).size : 1;
        }
        for (const sm of c.querySelectorAll('.slot small')) { const m = sm.textContent.match(/외 (\d+)(곳|개)/); if (m && +m[1] + 1 > K) out.push(`${(c.querySelector('h4')?.innerText || '').split('\n')[0]}: "${sm.textContent.trim()}" (예약처 ${K}곳)`); }
      }
      return [...new Set(out)].slice(0, 5);
    });
    for (const b of bad) add('중요', where, `시간 칸 예약처 수가 실제보다 많아요 — ${b}`, shot);
  }
  // 지도 버튼: 카드의 위치 줄(지역 · 지도)을 눌러 지도 창이 열리는지 (기간 검색에서 첫날에 없는 골프장이 안 열리던 문제)
  if (hash.startsWith('#results') && lang === 'ko' && !open) {
    const ids = await p.$$eval('#list .card', cs => cs.slice(0, 30).map(c => [c.dataset.id, (c.querySelector('h4')?.innerText || '').split('\n')[0]]));
    const dead = [];
    for (const [id, nm] of ids) {
      const ok = await p.evaluate(id => { const el = document.querySelector(`#list .card[data-id="${CSS.escape(id)}"] .loc`); if (!el) return null; el.click(); const d = document.querySelector('dialog.tgm[open]'); if (d) d.close(); return !!d; }, id);
      if (ok === false) dead.push(nm);
    }
    if (dead.length) add('중요', where, `지도 버튼을 눌러도 지도가 안 열려요 ${dead.length}곳: ${dead.slice(0, 5).join(', ')}`, shot);
  }
  // ── 판정 ──
  for (const e of errs.slice(0, 3)) add('치명', where, `스크립트 오류: ${e.slice(0, 160)}`, shot);
  if (r.sw > r.W + 2) add('중요', where, `가로로 넘쳐 옆으로 밀려요 (화면 ${r.W}px, 내용 ${r.sw}px)`, shot);
  if (r.over.length) add('중요', where, `화면 밖으로 삐져나간 요소: ${r.over.join(', ')}`, shot);
  if (r.overlaps.length) add('중요', where, `글자가 서로 겹쳐 보여요: ${r.overlaps.join(', ')}`, shot);
  if (r.tight.length) add('중요', where, `검색창 글자가 칸을 넘쳐요: ${r.tight.join(', ')}`, shot);
  if (r.bad.length) add('치명', where, `화면에 이상한 값이 보여요: ${r.bad.join(', ')}`, shot);
  if (r.kana.length) add('중요', where, `한국어 화면에 일본어 원문: ${r.kana.map(s => s.split('\n')[0].slice(0, 40)).join(' / ')}`, shot);
  if (r.hangul.length) add('중요', where, `${lang} 화면에 번역 안 된 한국어: ${r.hangul.join(' / ')}`, shot);
  if (r.empties) add('확인', where, `내용 없이 빈 상자 ${r.empties}개`, shot);
  if (ms > 8000) add('중요', where, `첫 화면까지 ${(ms / 1000).toFixed(1)}초 — 느려요`, shot);
  if (hash.startsWith('#results') && !r.nCards && !r.empty) add('치명', where, '결과 목록이 안 그려져요 (카드도, 빈 결과 안내도 없음)', shot);
  const ctry = (hash.match(/c=(\w+)/) || [])[1];
  if (lang === 'ko' && ctry && !open) {
    const ov = ctry !== 'KR' && ctry !== 'JP';
    for (const c of r.cards) {
      // 해외 카드는 1인 총액(캐디·카트 포함, 캐디 없는 나라는 카트 포함)이어야 합니다. '그린피만'·애매한 표기는 비교 기준이 달라요.
      const L = c.lbl.replace(/\s+/g, ' ');
      // 호주·뉴질랜드처럼 카트가 선택인 나라의 '1인 그린피 · 카트 선택(별도)'은 그 나라 기준이라 빼고, 포함 여부를 모르는 '별도'만 봅니다.
      if (ov && L && ((/그린피/.test(L) && /캐디·카트 별도|카트 별도/.test(L)) || !/1인/.test(L))) add('중요', where, `"${c.name}": 해외인데 1인 총액이 아닌/애매한 가격 표기 (${L.slice(0, 40)}) ${c.big}`, shot);
      if (/[A-Za-z]{4,}/.test(c.loc.replace(/[가-힣]+(\([가-힣]+\))? [A-Z][A-Za-z ]+/g, ''))) add('중요', where, `"${c.name}": 지역에 영어 (${c.loc})`, shot);
      const won = +((c.big.match(/₩\s?([\d,]+)/) || [])[1] || '').replace(/,/g, '');
      if (won && (won < 10000 || won > 3000000)) add('중요', where, `"${c.name}": 카드 가격이 비정상적으로 ${won < 10000 ? '싸요' : '비싸요'} (${c.big.replace(/\s+/g, ' ')}) — 통화·인원·상품 확인`, shot);
      if (/₩\s?0\b|₩NaN|^\s*$/.test(c.big) && c.big !== '') add('치명', where, `"${c.name}": 가격 표시 이상 (${c.big})`, shot);
    }
    const names = r.cards.map(c => c.name.replace(/\s/g, ''));
    const dup = names.filter((n, i) => n && names.indexOf(n) !== i);
    if (dup.length) add('중요', where, `같은 이름 카드가 목록에 두 번: ${[...new Set(dup)].join(', ')}`, shot);
  }
  for (const t of r.tables) if (!hash.includes('d2=') && t.sw > t.cw + 4 && ctx._vw <= 400) add('확인', where, `상세 표가 화면보다 넓어 옆으로 밀어야 봐요 (${t.sw}/${t.cw}px)`, shot);
  await p.close();
  return r;
}

const ONLY = opt('--countries'); // 예: --countries AU,NZ (고친 곳만 빨리 다시 볼 때)
const COUNTRIES = ONLY ? ONLY.split(',') : Object.keys(CTRY);
const runs = [
  { tag: '모바일', vw: 375, vh: 812, lang: 'ko' },
  { tag: 'PC', vw: 1280, vh: 900, lang: 'ko' },
  { tag: '모바일-영어', vw: 375, vh: 812, lang: 'en' },
  { tag: '모바일-일본어', vw: 375, vh: 812, lang: 'ja' },
  { tag: '모바일-중국어', vw: 375, vh: 812, lang: 'zh' },
  { tag: 'PC-영어', vw: 1280, vh: 900, lang: 'en' },
  { tag: '좁은PC-영어', vw: 1000, vh: 800, lang: 'en' },
];
for (const run of runs) {
  const ctx = await b.newContext({ viewport: { width: run.vw, height: run.vh }, locale: run.lang === 'ko' ? 'ko-KR' : run.lang === 'ja' ? 'ja-JP' : run.lang === 'zh' ? 'zh-CN' : 'en-US' });
  ctx._vw = run.vw;
  await ctx.addInitScript(l => { try { localStorage.setItem('tg-lang', l); localStorage.setItem('tg-leave-skip', String(Date.now())); } catch (e) {} }, run.lang);
  await check(ctx, run.tag, '홈', '', { lang: run.lang });
  const list = run.tag === '모바일' ? COUNTRIES : run.tag === '좁은PC-영어' ? [] : ['KR', 'JP', 'TH', 'VN'].filter(k => COUNTRIES.includes(k));
  for (const k of list) {
    await check(ctx, run.tag, CTRY[k], `#results?c=${k}&d=${date}&p=4`, { lang: run.lang });
    if (run.tag === '모바일' && ['KR', 'JP', 'TH', 'VN', 'PH', 'CN'].includes(k)) await check(ctx, run.tag, CTRY[k] + '-상세', `#results?c=${k}&d=${date}&p=4`, { open: true, lang: run.lang });
    // 기간 검색(최대 7일) 화면
    if (run.tag === '모바일' && ['KR', 'JP', 'TH', 'VN'].includes(k) && date2) await check(ctx, run.tag, CTRY[k] + '-기간', `#results?c=${k}&d=${date}&d2=${date2}&p=4`, { lang: run.lang });
  }
  await ctx.close();
}
await b.close();

// ── 보고서 ──
const LV = ['치명', '중요', '확인'];
issues.sort((x, y) => LV.indexOf(x.level) - LV.indexOf(y.level));
const n = lv => issues.filter(i => i.level === lv).length;
const lines = [`# 티고다 화면 자동 점검`, '', `${date} 기준 · 모바일 375px / PC 1280px / 영어·일본어·중국어 화면 · 치명 ${n('치명')} · 중요 ${n('중요')} · 확인 ${n('확인')}`, ''];
for (const lv of LV) {
  const L = issues.filter(i => i.level === lv); if (!L.length) continue;
  // 같은 화면의 같은 종류 문제는 한 줄로 묶고 예시 3개만 보여 줍니다.
  const G = new Map();
  for (const i of L) { const kind = i.text.replace(/"[^"]*"/g, '').replace(/\(.*$/, '').split(':')[0].trim(); const k = i.where + '|' + kind; if (!G.has(k)) G.set(k, { ...i, kind, ex: [] }); G.get(k).ex.push(i.text); }
  lines.push(`## ${lv} (${G.size}종류 · ${L.length}건)`, '');
  for (const g of G.values()) lines.push(`- **${g.where}** — ${g.ex.length > 1 ? `${g.kind} ${g.ex.length}건, 예: ${g.ex.slice(0, 3).join(' / ')}` : g.text}${g.shot ? ` · 스크린샷 \`${path.basename(g.shot)}\`` : ''}`.replace(/\n/g, ' '));
  lines.push('');
}
if (!issues.length) lines.push('문제를 찾지 못했어요.');
lines.push('', `사이트: ${PUBLIC}`);
const md = lines.join('\n');
if (OUT) fs.writeFileSync(OUT, md); else console.log(md);
console.error(`화면 점검: 치명 ${n('치명')} · 중요 ${n('중요')} · 확인 ${n('확인')}`);
if (STRICT && n('치명')) process.exit(1);
