// 일본어·중국어 지역 페이지의 글(제목·설명·표). 화면 문구 번역은 i18n 애드온 사전을 그대로 써서 사이트와 말이 같아요.
// 주소: /ja/golf/<나라>/<영어 지역 이름>/ , /zh/golf/<나라>/<영어 지역 이름>/
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

export const LOCALES = {
  ja: { html: 'ja', og: 'ja_JP', name: '日本語' },
  zh: { html: 'zh-Hans', og: 'zh_CN', name: '简体中文' },
};
// 일본어·중국어 페이지를 만드는 나라(동남아부터).
export const LOCAL_COUNTRIES = new Set(['TH', 'VN', 'PH', 'MY', 'ID', 'SG', 'KH', 'LA']);
const HAN = /[가-힣]/;
const esc = (s = '') => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const slug = (s) => s.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// i18n 애드온을 언어별로 한 번씩 돌려 번역 함수(tr)를 얻어요. home: 완성된 홈 HTML(시·군 이름표 TG_PLACES 가 들어 있어요).
export async function loadLocales(home = '') {
  const src = await readFile(new URL('../prototype/addons/i18n/i18n.js', import.meta.url), 'utf8');
  const m = home.match(/window\.TG_PLACES=(\{.*?\});window\.TG_KR=/);
  const places = m ? JSON.parse(m[1]) : {};
  const load = (lang) => { const window = { TG_LANG: lang, TG_PLACES: places }; vm.runInNewContext(src, { window, navigator: {}, localStorage: { getItem: () => null } }); return window.TGI18N.tr; };
  const en = load('en');
  return Object.fromEntries(Object.keys(LOCALES).map((l) => { const tr = load(l); return [l, { tr, en }]; }));
}

const T = {
  ja: {
    wd: '日月火水木金土', date: (m, d, w) => `${m}月${d}日(${w})`, fx: (n) => `約${n}円`, cur: 'JPY',
    title: (p, c, n) => `${p}のゴルフ場 料金比較・${n}コースの1人総額最安値（${c}）| Teegoda`,
    desc: (p, c, n) => `${c}・${p}のゴルフ場${n}コースの料金をまとめて比較。1人あたりの総額（キャディ・カート・決済手数料込み、キャディチップ別）を複数の予約サイトから集めました。日付ごとの最安値と予約サイトを確認できます。`,
    h1: (p) => `${p}のゴルフ場 料金比較`, heading: (p) => [`${p}のゴルフ場`, '1人総額の最安値を比較'],
    h2: (p, n, a, b) => `${p}のゴルフ場 ${n}コース・${a}〜${b}の最安値`,
    th: ['ゴルフ場・日付・予約サイト・料金に含まれるもの', '最安値(1人)'], none: '直近7日間の料金なし', short: 'パー3・ショート・9ホールのコース',
    note: '料金は各予約サイトの公開価格を集めたものです。キャディ・カート・決済手数料を加えた1人あたりの総額で比較しています（キャディチップ別）。9ホール、宿泊者限定、手数料やキャディ・カートの有無が分からないプランは比較から除いています。円の金額は取得日の為替レートによる参考値です。実際の料金と空き状況は予約サイトでご確認ください。',
  },
  zh: {
    wd: '日一二三四五六', date: (m, d, w) => `${m}月${d}日(周${w})`, fx: (n) => `约${n}元人民币`, cur: 'CNY',
    title: (p, c, n) => `${p}高尔夫球场价格对比・${n}家球场每人总价最低价（${c}）| Teegoda`,
    desc: (p, c, n) => `一次比较${c}${p}${n}家高尔夫球场的价格。汇总多个预订网站的每人总价（含球童、球车和支付手续费，球童小费另计），可查看每天的最低价和对应的预订网站。`,
    h1: (p) => `${p}高尔夫球场价格对比`, heading: (p) => [`${p}高尔夫球场`, '每人总价最低价对比'],
    h2: (p, n, a, b) => `${p}${n}家高尔夫球场・${a}至${b}最低价`,
    th: ['球场・日期・预订网站・价格包含内容', '最低价(每人)'], none: '近7天暂无价格', short: '三杆洞・短洞・9洞球场',
    note: '价格来自各预订网站的公开信息，按加上球童、球车和支付手续费后的每人总价比较（球童小费另计）。9洞、仅限住客，以及手续费或是否含球童球车不明的方案不参与比较。人民币金额按采集当日汇率换算，仅供参考。实际价格和余位请以预订网站为准。',
  },
};
// 포함 내역(incLabel)의 조각. 금액의 뜻이 바뀌는 말이라 사전에 맡기지 않고 모두 적어 두고, 없는 조각이 나오면 그 줄을 싣지 않아요.
const INC = {
  '그린피': ['グリーンフィー', '果岭费'], '캐디·카트 확인필요': ['キャディ・カートの有無は要確認', '是否含球童球车待确认'],
  '캐디·카트 포함': ['キャディ・カート込み', '含球童和球车'], '캐디·카트 별도': ['キャディ・カート別', '球童和球车另计'],
  '노캐디': ['キャディなし', '无球童'], '노캐디 셀프라운드': ['キャディなし・セルフプレー', '无球童自助打球'],
  '카트 포함': ['カート込み', '含球车'], '카트 없음': ['カートなし', '无球车'], '캐디 포함': ['キャディ込み', '含球童'],
  '캐디피 별도': ['キャディ代別', '球童费另计'], '캐디 선택': ['キャディ任意', '球童可选'],
  '세금 포함': ['税込み', '含税'], '결제 때 추가 금액 없음': ['決済時の追加料金なし', '付款时无额外费用'],
};
export const incLocal = (label, lang) => { const o = label.split(' · ').map((x) => INC[x]?.[lang === 'ja' ? 0 : 1]); return o.includes(undefined) ? null : o; };
const SYM = { JPY: '¥', THB: '฿', VND: '₫' };

// 지역 하나의 일본어/중국어 페이지 글. 지역·나라 이름을 옮길 수 없으면 null(한국어가 섞인 페이지를 내보내지 않아요).
export function localHub({ lang, tr: { tr, en }, h, rows, shorts, hubFrom, hubTo, price, toKrw, incLabel }) {
  if (!LOCAL_COUNTRIES.has(h.country)) return null;
  const t = T[lang];
  const place = tr(h.name); const country = tr(h.cname); const s = slug(en(h.name));
  if (HAN.test(place + country + en(h.name)) || !s) { console.warn(`${lang} 지역 페이지를 만들지 못했어요(번역 없음): ${h.cname} ${h.name}`); return null; }
  const day = (d) => { const x = new Date(`${d}T00:00:00Z`); return t.date(x.getUTCMonth() + 1, x.getUTCDate(), t.wd[x.getUTCDay()]); };
  const num = (n) => Math.round(n).toLocaleString('en-US');
  const money = (n, cur, fx) => {
    const k = toKrw(n, cur, fx); const r = toKrw(1, t.cur, fx); const v = k && r ? k / r : null;
    return `${SYM[cur] ?? `${cur} `}${num(n)}${v && cur !== t.cur ? `<br><small>(${t.fx(num(v >= 1000 ? Math.round(v / 10) * 10 : v))})</small>` : ''}`;
  };
  // 옮기지 못한 조각은 한국어로 두지 않고 빼요.
  const say = (x) => { const v = x ? tr(x) : ''; return HAN.test(v) ? '' : v; };
  const line = (r, best) => {
    const c = r.e.c; const name = say(c.nameEn || c.name);
    const inc = r.b ? incLocal(incLabel(r.b.o, c.country), lang) : [];
    if (!name || !inc) { console.warn(`${lang} 지역 페이지에서 뺀 줄(번역 없음): ${c.name}`); return ''; }
    const info = [say((c.sub || '').split(' > ').pop()), ...(r.b ? [day(r.b.date), say(r.b.o.site), ...inc] : [t.none])].filter(Boolean);
    return `<tr${best && r.b ? ' class="best"' : ''}><td><b>${esc(name)}</b><br><small>${info.map(esc).join(' · ')}</small></td><td class="n">${r.b ? money(price(r.b.o), r.b.o.cur, r.b.fx) : ''}</td></tr>`;
  };
  const table = (list, mark) => `<table><thead><tr><th>${t.th[0]}</th><th class="n">${t.th[1]}</th></tr></thead><tbody>\n${list.map((r, i) => line(r, mark && i === 0)).filter(Boolean).join('\n')}\n</tbody></table>`;
  const n = h.list.length;
  const [l1, l2] = t.heading(place);
  return {
    lang, path: `${lang}/golf/${h.cc}/${s}/`, title: t.title(place, country, n), desc: t.desc(place, country, n), h1: t.h1(place),
    heading: `<span class="l2">${esc(l1)}</span> <span class="l2">${esc(l2)}</span>`,
    summary: `<style>.seohub table{width:100%;border-collapse:collapse;font-size:14px}.seohub th,.seohub td{padding:9px 10px;border-bottom:1px solid #e6ebe7;text-align:left;vertical-align:top}.seohub .n{text-align:right;white-space:nowrap}.seohub small{color:#5a6b60}.seohub th,.seohub td{white-space:normal}.seohub td.n,.seohub th.n{white-space:nowrap}.seohub h2{font-size:18px;margin:18px 0 8px}.seohub .note{font-size:12.5px;color:#5a6b60}</style>
<h2>${esc(t.h2(place, n, day(hubFrom), day(hubTo)))}</h2>
${table(rows, true)}${shorts.length ? `<h2>${t.short}</h2>${table(shorts, false)}` : ''}
<p class="note">${t.note}</p>`,
  };
}
