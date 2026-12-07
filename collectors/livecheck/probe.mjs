const B='https://www.baigolf.com';const date='2026-12-14';
const H={'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)','Accept-Language':'ko-KR,ko;q=0.9'};
for(const sid of ['7187','12']){const u=`${B}/list_c.php?${new URLSearchParams({page:'1',keyword:'',s_type:'provinces',s_id:sid,date,time:'',price:'',pay:'',oby:'0',ser:'',pref:'0',lan:'ko_kr'})}`;
const h=await (await fetch(u,{headers:H})).text();const bl=h.split('<div class="course_list_x">').slice(1);
console.log('status ok sid',sid,'blocks',bl.length);
for(const b of bl.slice(0,6)){const s=(b.match(/<span class="score">([\s\S]*?)<\/span>/)||[])[1];const ctx=(b.match(/[\s\S]{0,200}<span class="score">[\s\S]{0,300}/)||[''])[0].replace(/\s+/g,' ');console.log('status ok score',JSON.stringify(s),'ctx',ctx.slice(0,500))}
await new Promise(r=>setTimeout(r,2000))}
