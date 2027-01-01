// 패키지 상세 글에서 '포함 / 불포함' 목록과 숙소 이름을 뽑아요(상품 카드 한눈에 보기용, 2027-01-01 사용자 요청).
// 판매처마다 글 모양이 달라서 세 가지를 봐요.
//  1) '포함사항 … 불포함사항 …' 제목이 따로 있는 글(노랑풍선 등)
//  2) '포함사항<탭>불포함사항' 두 칸 표(참좋은여행): 탭 왼쪽 = 포함, 오른쪽 = 불포함
//  3) 제목 없이 ■ 목록만 있는 글(골프투어로): 금액(바트·달러·원)이 적힌 줄은 현지에서 따로 내는 항목이라 불포함으로, 나머지는 포함으로 봐요.
const BUL = /^\s*(?:[■□●○◆◇▶▷►•·\-*※✔✅]|\d{1,2}\s*[.,)]\s*)/;
const STOP = /^(약관|취소|상품평점|여행후기|여행 요약|이런 분께|일정표|일정 ·|상세일정|호텔\/관광지|참고사항|유의사항|안내사항|기타|쇼핑|선택관광|-{5,})/;
const MONEY = /(\d[\d,]*\s*(바트|밧|THB|달러|불|USD|\$|원|동|VND|페소|엔))|\$\s*\d/i;
const NOTE = /^(※|\*)/;
const clean = (s) => s.replace(BUL, '').replace(/^\s*[■□●○◆◇▶▷►•·\-*]\s*/, '').replace(/\s+/g, ' ').trim();
const short = (s) => (s.length > 42 ? s.slice(0, 41).trim() + '…' : s);
// 화면 버튼 글자('열기/닫기')나 보험사 이름만 있는 줄은 빼요. 보험 줄이 여러 개면 첫 줄만(2027-01-01).
const JUNKL = /^(열기|닫기|열기\s*\/\s*닫기|더\s*보기|접기|펼치기|상세\s*보기|삼성화재|현대해상|DB손해보험|KB손해보험|메리츠화재|한화손해보험|롯데손해보험|AIG|에이스손해보험|흥국화재)$/i;
const uniq = (a) => { let ins = false; return [...new Set(a.map(clean).filter((s) => s.length >= 2 && !/^(포함|불포함)/.test(s) && !JUNKL.test(s)).filter((s) => (/보험/.test(s) ? (ins ? false : (ins = true)) : true)).map(short))]; };

export function incExc(text) {
  const L = text.split('\n').map((l) => l.replace(/\u00a0/g, ' ').trimEnd());
  const inc = [], exc = [];
  // 2) 두 칸 표
  let k = L.findIndex((l) => /포함\s*사항\s*\t+\s*불포함\s*사항/.test(l));
  if (k >= 0) {
    let right = false;
    for (let i = k + 1; i < Math.min(L.length, k + 30); i++) {
      const l = L[i]; if (!l.trim()) continue; if (STOP.test(l.trim()) || /^상품평점|^총 \d+개/.test(l.trim())) break;
      if (l.includes('\t')) { const [a, ...b] = l.split(/\t+/); if (a.trim()) inc.push(a); if (b.join(' ').trim()) exc.push(b.join(' ')); right = true; }
      else (right ? exc : inc).push(l);
    }
    return { inc: uniq(inc), exc: uniq(exc), how: 'table' };
  }
  // 1) 제목이 따로 있는 글
  const hi = L.findIndex((l) => /^\s*(\[?\s*)?포함\s*(사항|내역|내용)\s*\]?\s*$/.test(l));
  const he = L.findIndex((l) => /^\s*(\[?\s*)?불\s*포함\s*(사항|내역|내용)?\s*\]?\s*$/.test(l));
  if (hi >= 0 || he >= 0) {
    const take = (from, to) => { const o = []; for (let i = from + 1; i < Math.min(L.length, from + 25, to > from ? to : 1e9); i++) { const l = L[i].trim(); if (!l) continue; if (STOP.test(l) || /^\s*(불\s*)?포함\s*(사항|내역)/.test(l)) break; if (NOTE.test(l) || /^\(/.test(l)) continue; if (BUL.test(l) || l.length <= 30) o.push(l); else break; } return o; };
    if (hi >= 0) inc.push(...take(hi, he));
    if (he >= 0) exc.push(...take(he, -1));
    return { inc: uniq(inc), exc: uniq(exc), how: 'head' };
  }
  // 3) ■ 목록만 있는 글: 연속된 ■ 줄 묶음 중 가장 긴 것
  let best = [], cur = [];
  for (const l of L) { if (/^\s*■/.test(l)) cur.push(l); else if (l.trim() && !/^\s*※/.test(l)) { if (cur.length > best.length) best = cur; cur = []; } }
  if (cur.length > best.length) best = cur;
  if (best.length >= 3) { for (const l of best) (MONEY.test(l) ? exc : inc).push(l); return { inc: uniq(inc), exc: uniq(exc), how: 'bullets' }; }
  return { inc: [], exc: [], how: null };
}

// '숙소는 아유타야 시내의 센타라 아유타야 호텔과 칸타리 호텔입니다' 같은 문장에서 호텔 이름을 뽑아요.
export function stayNames(text) {
  const out = [];
  for (const m of text.matchAll(/(?:숙소|숙박|호텔)(?:는|은|:|：)\s*([^\n.]{4,80})/g)) {
    const s = m[1].replace(/(입니다|이에요|예정|또는 동급.*|등\s*$)/g, '').replace(/^[^ ]+\s(시내|중심)의\s/, '');
    for (let h of s.split(/\s*(?:과|와|,|\/|및)\s+|\s*,\s*/)) {
      h = h.replace(/^.*?(?:시내|중심|인근)의\s+/, '').replace(/\s*\(.*$/, '').trim();
      if (/(호텔|리조트|hotel|resort)$/i.test(h) && h.length >= 5 && h.length <= 30 && !/(전 일정|일정|2인|1실|특급|동급|이동)/.test(h)) out.push(h);
    }
  }
  return [...new Set(out)];
}
