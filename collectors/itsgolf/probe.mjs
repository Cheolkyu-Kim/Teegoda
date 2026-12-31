// 이츠골프가 0건을 준 까닭 확인용(요청 4번, 2.5초 간격)
const B='https://www.itsgolf.co.kr';
const H={'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)','Content-Type':'application/x-www-form-urlencoded'};
const t=(s)=>s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
async function go(label,path,o){await new Promise(r=>setTimeout(r,2500));const r=await fetch(B+path,o);const h=await r.text();
console.log(`\n== ${label} ${r.status} ${r.url} ${h.length}자 go_popup ${(h.match(/go_popup/g)||[]).length} tr ${(h.match(/<tr/g)||[]).length}`);
console.log('입력값',(h.match(/<input[^>]*(search|page|Page)[^>]*>/g)||[]).slice(0,12).join('\n'));
const i=h.indexOf('<tbody');console.log('표',h.slice(i<0?0:i,(i<0?0:i)+1500));console.log('글',t(h).slice(0,1200));}
const body=(d)=>new URLSearchParams({searchState:'00',searchGolfId:'0',searchStartDate:d,searchEndDate:d,searchField:'',orderingType:'',isAjax:'N',isPagingChkDate:'Y',currentPage:'1'});
await go('첫 화면','/',{headers:{'User-Agent':H['User-Agent']}});
await go('목록 GET','/time/time.getTimeList',{headers:{'User-Agent':H['User-Agent']}});
await go('1/10','/time/time.getTimeList',{method:'POST',headers:H,body:body('2027.01.10')});
await go('조인 1/10','/join/join.getJoinList',{method:'POST',headers:H,body:body('2027.01.10')});
