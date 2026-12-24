#!/usr/bin/env node
// 사이트 데이터 자동 점검 (QA)
// 만들어진 site/days/real-*.json 을 읽어, 사람이 하나하나 보지 않아도 잡을 수 있는 문제를 한국어 보고서로 뽑습니다.
//   node scripts/qa/qa-data.mjs site/days --out qa-report.md [--json qa.json] [--strict]
// --strict 이면 '치명'(사이트가 통째로 깨지는 문제: 날짜 파일 깨짐·골프장 0곳·환율 없음)이 있을 때 종료 코드 1 (배포 막기용).
// 카드 한두 장의 이상한 가격·이름은 '중요'로 보고만 하고 배포는 막지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { isHalf } from '../half.mjs';

const args = process.argv.slice(2);
const dir = args.find(a => !a.startsWith('--')) || 'site/days';
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const OUT = opt('--out'), JOUT = opt('--json'), STRICT = args.includes('--strict');
const SITE = process.env.QA_SITE || 'https://teegoda.com/';

const CTRY = { KR: '대한민국', JP: '일본', TH: '태국', VN: '베트남', PH: '필리핀', MY: '말레이시아', ID: '인도네시아', CN: '중국', TW: '대만', AU: '호주', US: '미국', GU: '괌', NZ: '뉴질랜드', SG: '싱가포르', KH: '캄보디아', LA: '라오스', AE: '아랍에미리트', MU: '모리셔스', OM: '오만', LK: '스리랑카' };
const cn = k => CTRY[k] || k;

const files = fs.readdirSync(dir).filter(f => /^real-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
if (!files.length) { console.error(`점검할 날짜 파일이 없어요: ${dir}`); process.exit(2); }

// 문제 모음: key 로 같은 문제를 날짜 여러 개에 걸쳐 한 줄로 묶습니다.
const issues = new Map();
function add(level, area, key, text, { c, date, country } = {}) {
  const k = level + '|' + area + '|' + key;
  let it = issues.get(k);
  if (!it) { it = { level, area, text, dates: new Set(), country: country || c?.country, name: c?.name, id: c?.id }; issues.set(k, it); }
  if (date) it.dates.add(date);
}
const link = (country, date, name) => `${SITE}#results?c=${country}&d=${date}` + (name ? ` (\`${name}\`)` : '');

const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
// 같은 골프장 판정용 이름: 띄어쓰기·CC/GC 표기·괄호만 무시합니다. '골프클럽'과 '컨트리클럽'은 다른 골프장일 수 있어 남겨요.
const nameKey = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/\(.*?\)|（.*?）/g, '').replace(/\b(cc|gc)\b|c\.c|g\.c/g, '')
  .replace(/[\s·&.\-_]/g, '');

// ── 할인 기준값(baseline.json) 통화 점검 ──
// 할인(추천 골프장·이글/버디)은 우리 기준값과 티타임 가격을 비교해요. 기준값은 예약처 통화로 저장돼 있어서
// 통화가 다른 값끼리 숫자 그대로 비교하면 가짜 할인이 생깁니다(2026-12-22 서밋 윈드밀 -61%). 다시 생기지 않게 매번 확인해요.
let BL = null;
try { BL = JSON.parse(fs.readFileSync(path.join(dir, 'baseline.json'), 'utf8')); } catch { BL = null; }
if (!BL) add('중요', '할인 기준', 'nobl', 'baseline.json 이 없어요 — 할인 표시가 모두 숨겨져요');
else if (!BL.cur) add('중요', '할인 기준', 'nocur', 'baseline.json 에 통화(cur)가 없어요 — 할인 표시가 모두 숨겨져요(통화를 모르면 보여 주지 않음)');
const big = []; // 큰 할인 목록(사람이 눈으로 확인)
const slotOf = (t, k) => { const m = String(t || '').match(/^(\d\d):(\d\d)/); if (!m) return 'f'; const H = +m[1] + +m[2] / 60; return H < 7 ? 'd' : H < 11 ? 'm' : H < (k === 'KR' ? 16 : 14) ? 'a' : 't'; };
const perDay = []; // 날짜별 국가·예약처 개수 (갑자기 빠진 곳 찾기)
for (const f of files) {
  const date = f.slice(5, 15);
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); }
  catch (e) { add('치명', '데이터', 'json' + date, `${date} 데이터 파일을 읽을 수 없어요: ${e.message}`, { date }); continue; }
  const fx = (d.fx && d.fx.krw) || {};
  const toKrw = (v, cur) => cur === 'KRW' ? v : (fx[cur] ? v * fx[cur] : NaN);
  const C = d.courses || [];
  if (!C.length) add('치명', '데이터', 'empty' + date, `${date}: 골프장이 0곳이에요 (수집·합치기 실패)`, { date });
  const cnt = {};
  perDay.push({ date, cnt });

  // 카드 1장 = 골프장 1곳. 카드에 보이는 대표 가격(1인 총액)을 원화로.
  const cardKrw = c => {
    const v = c.offers.filter(o => !o.join && !o.guest && !o.fu && !o.dk && !o.hu).map(o => toKrw(o.tot ?? o.price, o.cur)).filter(Number.isFinite);
    return v.length ? Math.min(...v) : NaN;
  };
  const byCountry = {};
  for (const c of C) (byCountry[c.country] ||= []).push(c);

  for (const [k, list] of Object.entries(byCountry)) {
    const prices = list.map(cardKrw).filter(Number.isFinite);
    const med = median(prices);
    const seen = new Map(); const seenLl = new Map();
    for (const c of list) {
      for (const o of c.offers) { const s = k + '|' + o.site; cnt[s] = (cnt[s] || 0) + 1; }
      // ── 가격 ──
      for (const o of c.offers) {
        if (!(o.price > 0) || !Number.isFinite(o.price)) add('중요', '가격', 'bad' + c.id + o.site, `가격이 0·빈값·숫자 아님 (${o.site}: ${o.price})`, { c, date });
        if (!fx[o.cur] && o.cur !== 'KRW') add('치명', '가격', 'fx' + o.cur, `환율이 없는 통화 ${o.cur} — 원화로 못 바꿔요 (${o.site})`, { c, date });
        if (o.price > 0 && o.tot != null && o.tot < o.price) add('중요', '가격', 'tot' + c.id + o.site, `1인 총액(${o.tot})이 그린피(${o.price})보다 작아요 (${o.site})`, { c, date });
      }
      // 일본은 카드 가격이 인원별 총액(할증 포함)으로 화면에서 다시 계산돼서 여기서는 건너뛰고 화면 점검에서 봅니다.
      const p = k === 'JP' ? NaN : cardKrw(c);
      if (Number.isFinite(p)) {
        if (p < 10000) add('중요', '가격', 'abslo' + c.id, `대표 가격이 ₩${Math.round(p).toLocaleString()} — 너무 싸요 (단위·통화 오류 의심)`, { c, date });
        else if (p > 3000000) add('중요', '가격', 'abshi' + c.id, `대표 가격이 ₩${Math.round(p).toLocaleString()} — 너무 비싸요 (통화·인원 오류 의심)`, { c, date });
        else if (med && p < med / 3.5) add('확인', '가격', 'lo' + c.id, `${cn(k)} 중간값(₩${Math.round(med).toLocaleString()})보다 3.5배 이상 싸요: ₩${Math.round(p).toLocaleString()}`, { c, date });
        else if (med && p > med * 5) add('확인', '가격', 'hi' + c.id, `${cn(k)} 중간값(₩${Math.round(med).toLocaleString()})보다 5배 이상 비싸요: ₩${Math.round(p).toLocaleString()}`, { c, date });
      }
      // 같은 골프장 안에서 예약처끼리 가격 차이가 너무 크면 (기준·통화가 다를 가능성)
      const siteMin = {};
      for (const o of c.offers) { if (o.join || o.guest || o.fu || o.dk || o.hu || o.hu) continue; const v = toKrw(o.tot ?? o.price, o.cur); if (Number.isFinite(v)) siteMin[o.site] = Math.min(siteMin[o.site] ?? Infinity, v); }
      const sv = Object.entries(siteMin);
      if (sv.length >= 2) {
        const lo = sv.reduce((a, b) => a[1] < b[1] ? a : b), hi = sv.reduce((a, b) => a[1] > b[1] ? a : b);
        if (hi[1] > lo[1] * 3) add('확인', '가격', 'spread' + c.id, `예약처 간 가격이 3배 넘게 달라요: ${lo[0]} ₩${Math.round(lo[1]).toLocaleString()} ↔ ${hi[0]} ₩${Math.round(hi[1]).toLocaleString()} (포함 내역·9홀·통화 확인)`, { c, date });
      }
      // 9홀만 카드 대표 가격이 되는 경우
      const minO = c.offers.filter(o => !o.join && !o.guest && !o.fu && !o.dk && !o.hu).reduce((a, o) => { const v = toKrw(o.tot ?? o.price, o.cur); return v < a[0] ? [v, o] : a; }, [Infinity, null])[1];
      if (k !== 'JP' && minO && /9\s*홀/.test(String(minO.layout || '') + (minO.plan || '')) && c.offers.some(o => !/9\s*홀/.test(String(o.layout || '') + (o.plan || ''))))
        add('확인', '가격', '9h' + c.id, `9홀 상품이 카드 최저가로 보여요 (${minO.site} ${minO.cur} ${minO.price}) — 18홀과 같은 기준이 아님`, { c, date });
      // ── 1인 총액 기준 (해외: 캐디·카트 포함) ──
      if (k !== 'KR' && k !== 'JP') {
        const noBasis = c.offers.filter(o => o.tot == null);
        if (noBasis.length) add('확인', '가격 기준', 'basis' + k + '|' + noBasis[0].site, `${cn(k)} · ${noBasis[0].site}: 캐디·카트 포함 1인 총액(tot)이 없는 가격이 있어요 — 다른 예약처와 같은 기준인지 알 수 없음`, { c, date, country: k });
      }
      // ── 카드 최저가(minPrice)가 원화로 가장 싼 가격인지 (숫자 그대로 고르면 통화가 섞일 때 틀려요) ──
      if (c.minPrice > 0 && c.minCur) {
        const pool = [c.offers.filter(o => o.price > 0 && !o.guest && !o.fu && !o.h9 && !o.dk && !o.hu), c.offers.filter(o => o.price > 0)].find(a => a.length) || [];
        const lo = Math.min(...pool.map(o => toKrw(o.price, o.cur || 'KRW')).filter(Number.isFinite)), mk = toKrw(c.minPrice, c.minCur);
        if (Number.isFinite(lo) && Number.isFinite(mk) && mk > lo * 1.001) add('중요', '가격', 'minp' + c.id, `카드 최저가(${c.minCur} ${c.minPrice}, ₩${Math.round(mk).toLocaleString()})가 원화로 가장 싼 가격(₩${Math.round(lo).toLocaleString()})이 아니에요 — 통화 섞임 의심`, { c, date });
      }
      // ── 할인 기준 통화 ──
      if (BL && BL.cur) {
        const parts = [...new Set([c.id, ...c.id.split('+')])];
        const cc = {}; for (const o of c.offers) if (o.price > 0) cc[o.cur || 'KRW'] = (cc[o.cur || 'KRW'] || 0) + 1;
        const wk = new Date(date + 'T00:00:00Z').getUTCDay(), dk = wk === 0 || wk === 6 ? 'we' : 'wd';
        for (const o of c.offers) {
          if (!(o.price > 0) || o.guest || o.fu || o.dk || o.hu || /양도|조인/.test(o.site || '')) continue;
          const key = `${dk}:${slotOf(String(o.time || '').split(',')[0], k)}${isHalf(o) ? ':9' : ''}`;
          const vs = parts.map(i => { const v = ((BL.u || {})[i] || {})[key], bc = BL.cur[i]; return { i, v, bc, kv: v > 0 && bc ? toKrw(v, bc) : NaN, n: ((BL.n || {})[i] || {})[key] || 0 }; }).filter(x => Number.isFinite(x.kv));
          if (!vs.length) continue;
          const m = vs.reduce((a, x) => (x.kv < a.kv ? x : a));
          const xc = o.cur || 'KRW', pk = toKrw(o.base ?? o.price, xc), r = 1 - pk / m.kv;
          // 화면 규칙과 같게: 기준값 통화 ≠ 티타임 통화면 할인을 숨겨요. 그런데 숫자 그대로 비교하면 할인처럼 보이는 경우를 세어 둡니다.
          if (m.bc !== xc) { const rawR = 1 - (o.base ?? o.price) / m.v; if (rawR >= 0.1 && !(r >= 0.1)) add('확인', '할인 기준', 'xcur' + c.id + o.site + xc, `통화가 다른 기준값(${m.bc} ${m.v})과 티타임(${xc} ${o.base ?? o.price})을 숫자 그대로 비교하면 -${Math.round(rawR * 100)}%로 보여요 — 화면은 숨김 (원화로는 ${Math.round(r * 100)}%)`, { c, date }); continue; }
          if (m.n >= (BL.min || 5) && r >= 0.4 && r <= 0.7) big.push({ r, date, c, o, m, pk });
        }
        // 예약처 하나뿐인 골프장: 기준값 통화와 오늘 가장 많이 쓰인 통화가 다르면, 통화가 바뀐 거라 할인이 숨겨져요.
        const top = Object.entries(cc).sort((a, b) => b[1] - a[1])[0], bc1 = BL.cur[c.id];
        if (parts.length === 1 && bc1 && top && top[0] !== bc1) add('확인', '할인 기준', 'blcur' + c.id, `기준값 통화(${bc1})와 오늘 가격 통화(${top[0]})가 달라요 — 이 골프장 할인은 숨겨져요`, { c, date });
      }
      // ── 이름 ──
      const nm = c.name || '';
      if (!nm.trim()) add('중요', '이름', 'noname' + c.id, '골프장 이름이 비어 있어요', { c, date });
      if (/[぀-ヿ！-～]/.test(nm) || (k !== 'CN' && k !== 'TW' && /[一-鿿]/.test(nm))) add('중요', '이름', 'raw' + c.id, `한국어로 바뀌지 않은 원문 이름: ${nm}`, { c, date });
      if (/[A-Za-z]{4,}/.test(nm.replace(/\b(?:CC|GC|PGA|OCT|CITIC|COSCO|COFCO|TPC|BBS|SQH|CCK|KOMA|TBC|PGM|BFA|C\.C|G\.C|SG|O2)\b/g, ''))) add('확인', '이름', 'latin' + c.id, `영어가 섞인 이름: ${nm}`, { c, date });
      if (/\)\s*\(/.test(nm) || nm.length > 32) add('확인', '이름', 'long' + c.id, `괄호가 겹치거나 너무 긴 이름: ${nm}`, { c, date });
      if (/연습장|레슨|스크린|lesson/i.test(nm)) add('중요', '이름', 'notcourse' + c.id, `골프장이 아닌 곳으로 보여요 (연습장·레슨): ${nm}`, { c, date });
      if (/^\d+$/.test(nm.trim())) add('중요', '이름', 'num' + c.id, `이름이 숫자뿐이에요: ${nm}`, { c, date });
      if (k === 'KR' && /C\.C|G\.C|컨트리클럽|골프클럽|\s(CC|GC)$/.test(nm)) add('확인', '이름', 'krform' + c.id, `대한민국 골프장 이름 표기 규칙(○○CC) 아님: ${nm}`, { c, date });
      // ── 같은 골프장이 카드 여러 장 ──
      const nk = k + '|' + nameKey(nm) + '|' + (c.area || '').split('(')[0].trim();
      if (nameKey(nm).length >= 2 && !/9홀|비공개|가명/.test(nm)) { // 9홀 퍼블릭·이름 감춘 곳은 일부러 따로 둔 카드
        if (seen.has(nk)) add('중요', '중복 카드', 'dup' + nk, `같은 골프장이 카드 2장으로 나뉘어요: "${seen.get(nk).name}" / "${nm}" (${c.area})`, { c, date });
        else seen.set(nk, c);
      }
      if (Array.isArray(c.ll) && c.ll.length === 2) {
        const lk = k + '|' + c.ll.map(v => (+v).toFixed(3)).join(',');
        const o2 = seenLl.get(lk);
        if (o2 && nameKey(o2.name) !== nameKey(nm)) add('확인', '중복 카드', 'll' + lk, `같은 위치(좌표)에 카드 2장: "${o2.name}" / "${nm}"`, { c, date });
        else if (!o2) seenLl.set(lk, c);
      }
      // ── 위치·사진 ──
      const area = c.area || '';
      if (!area) add('중요', '위치', 'noarea' + c.id, '지역이 비어 있어요', { c, date });
      // 중국은 '상하이(상해) Shanghai'처럼 영문 병기가 사용자 요청(2026-12-07)이라 빼요.
      if (/[A-Za-z]{3,}/.test(area.replace(/[가-힣]+(\([가-힣]+\))? [A-Z][A-Za-z ]+/g, ''))) add('중요', '위치', 'areaEn' + area, `지역 이름에 영어가 섞여 있어요: "${area}"`, { c, date });
      const parts = area.split('>').map(s => s.trim());
      if (parts.length === 2 && parts[0] === parts[1]) add('확인', '위치', 'areaDup' + area, `지역이 같은 말 반복: "${area}"`, { c, date });
      if (k === 'KR' && !area.includes('>')) add('중요', '위치', 'krcity' + c.id, `대한민국 '권역 > 시·군' 아님: "${area}"`, { c, date });
      if (!c.image) add('확인', '사진', 'noimg' + k, `${cn(k)}: 사진 없는 골프장이 있어요`, { c, date, country: k });
      // ── 예약 링크 ──
      for (const o of c.offers) if (!(o.url || (c.urls && c.urls[o.site]) || c.urlTpl)) add('중요', '링크', 'nourl' + c.id + o.site, `예약 링크가 없어요 (${o.site})`, { c, date });
    }
  }
}

// 날짜별로 국가·예약처가 갑자기 빠진 곳
for (let i = 1; i < perDay.length; i++) {
  const a = perDay[i - 1], b = perDay[i];
  for (const [s, n] of Object.entries(a.cnt)) {
    const m = b.cnt[s] || 0;
    if (n >= 20 && m < n * 0.3 && i < perDay.length - 1) { const [k, site] = s.split('|'); add('중요', '수집 누락', 'drop' + s + b.date, `${cn(k)} · ${site}: ${a.date} ${n}개 → ${b.date} ${m}개로 급감`, { date: b.date, country: k }); }
  }
}

// 큰 할인(40~70%) 상위: 원래 통화와 원화를 같이 적어, 사람이 보고 이상한지 바로 알 수 있게
{ const seenB = new Set();
  for (const b of big.sort((x, y) => y.r - x.r)) { if (seenB.has(b.c.id) || seenB.size >= 15) continue; seenB.add(b.c.id);
    add('확인', '큰 할인', 'big' + b.c.id, `-${Math.round(b.r * 100)}%: 기준값 ${b.m.bc} ${b.m.v.toLocaleString()} (₩${Math.round(b.m.kv).toLocaleString()}, ${b.m.n}일, ${b.m.i}) → ${b.o.site} ${b.o.time || ''} ${b.o.cur || 'KRW'} ${(b.o.base ?? b.o.price).toLocaleString()} (₩${Math.round(b.pk).toLocaleString()})`, { c: b.c, date: b.date }); } }

// ── 보고서 ──
const LV = ['치명', '중요', '확인'];
const list = [...issues.values()].sort((x, y) => LV.indexOf(x.level) - LV.indexOf(y.level) || x.area.localeCompare(y.area) || (x.country || '').localeCompare(y.country || ''));
const count = lv => list.filter(i => i.level === lv).length;
const lines = [`# 티고다 자동 점검 보고서`, '', `점검 날짜 파일 ${files.length}개 (${files[0].slice(5, 15)} ~ ${files.at(-1).slice(5, 15)}) · 치명 ${count('치명')} · 중요 ${count('중요')} · 확인 ${count('확인')}`, ''];
for (const lv of LV) {
  const L = list.filter(i => i.level === lv); if (!L.length) continue;
  lines.push(`## ${lv} (${L.length})`, '');
  const areas = [...new Set(L.map(i => i.area))];
  for (const ar of areas) {
    const A = L.filter(i => i.area === ar);
    lines.push(`### ${ar} (${A.length})`, '');
    for (const i of A.slice(0, 60)) {
      const ds = [...i.dates].sort(); const d0 = ds[0];
      const who = i.name ? `**${i.name}** (${cn(i.country)})` : (i.country ? `**${cn(i.country)}**` : '');
      lines.push(`- ${who}${who ? ' — ' : ''}${i.text}${ds.length ? ` · ${ds.length}일${d0 && i.country ? ` · [보기](${link(i.country, d0)})` : ''}` : ''}`);
    }
    if (A.length > 60) lines.push(`- …외 ${A.length - 60}건`);
    lines.push('');
  }
}
const md = lines.join('\n');
if (OUT) fs.writeFileSync(OUT, md); else console.log(md);
if (JOUT) fs.writeFileSync(JOUT, JSON.stringify(list.map(i => ({ ...i, dates: [...i.dates].sort() })), null, 1));
console.error(`치명 ${count('치명')} · 중요 ${count('중요')} · 확인 ${count('확인')}`);
if (STRICT && count('치명')) process.exit(1);
