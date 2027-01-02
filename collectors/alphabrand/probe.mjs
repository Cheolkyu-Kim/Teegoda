const K = process.env.CALC_ALPHA_KEY || '';
const h = await (await fetch(`https://live.teegoda.com/a/${K}/list.html`)).text();
const i0 = h.indexOf('const D='); const D = JSON.parse(h.slice(i0 + 8, h.indexOf(';\n', i0)));
const B = ['아카라 호텔', '뉴월드 호이아나 호텔', 'FLC 럭셔리 리조트', '뮬리아 리조트', '무엉탄 럭셔리 호텔', '아카시아 호텔', '크라운 플라자 리조트', '뫼벤픽 호텔', '모벤펙 호텔', '오크우드 호텔', '티니디 호텔', '센타라 호텔', '샹그릴라 호텔', '멜리아호텔', '힐튼 호텔', '홀리데이인 호텔', '인터컨티넨탈 호텔', '쉐라톤 호텔', '하얏트 호텔', '래디슨 호텔', '모벤픽 리조트', '포시즌스 리조트', '안다즈 호텔', '아스톤 호텔', '파라다이스 호텔', '프라우드호텔', '제이 파타야', '오션 리조트', '아트 호텔', '인피니트 호텔', '고베 호텔', '도미인 호텔', '온천 호텔', '오쿠라 호텔', '티스마트 호텔', '제이알 호텔', '하이퍼 리조트', '파 70 리조트', '화이 호텔', '진스케이프 호텔', '디스커버리 호텔', '미션 힐스 리조트', '미션힐스 리조트', '햄튼바이 힐튼 호텔', '힐튼가든인 호텔', '르메르디앙 호텔', '바이 호텔', '로이스 호텔', '더 퍼스트 호텔', '페어필드 by 메리어트 호텔', '그린리치 호텔', '아소 호텔', '프린스 스마트 인 호텔', '콜렉티브 호텔', '센타라 리버사이드 호텔', '엠파이어 호텔'];
for (const b of B) { const its = D.items.filter((x) => x.f && (x.f.hotel || []).includes(b)); if (!its.length) continue;
  console.log('BR ' + JSON.stringify({ b, n: its.length, items: its.slice(0, 3).map((x) => ({ s: x.s, t: x.t.slice(0, 60), u: x.u, c: x.c })) })); }
