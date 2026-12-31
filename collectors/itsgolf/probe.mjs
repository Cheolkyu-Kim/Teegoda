// 이츠골프가 0건을 준 까닭 확인용(요청 4번, 2.5초 간격)
const B='https://www.itsgolf.co.kr';
const H={'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)','Content-Type':'application/x-www-form-urlencoded'};
const t=(s)=>s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

const g=async(p,o={})=>{await new Promise(r=>setTimeout(r,2500));const r=await fetch(B+p,{...o,headers:o.method?H:{'User-Agent':H['User-Agent']}});return r.text();};
const h=await g('/time/time.getTimeList');
const trs=[...h.matchAll(/<tr[\s\S]*?<\/tr>/g)].map(m=>m[0].replace(/\s+/g,' '));
console.log('== 시작 행',trs.length);trs.forEach((x,i)=>{if(i<12||i>trs.length-6)console.log(i,x.slice(0,500));});
console.log('== 폼/스크립트');
for(const m of h.matchAll(/<script[^>]*src="([^"]+)"/g))console.log('src',m[1]);
for(const m of h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)){const c=m[1].replace(/\s*\n\s*/g,'\n');if(/search|ajax|paging|Page/i.test(c))console.log('--js',c.length,'\n'+c.slice(0,9000));}
console.log('== 페이지',(h.match(/<div[^>]*pag[\s\S]{0,900}/)||[''])[0].replace(/\s+/g,' '));
console.log('== 안내',(t(h).match(/.{0,120}(점검|조회된|없습니다|로그인 후|공지).{0,120}/g)||[]).slice(0,10).join('\n'));
