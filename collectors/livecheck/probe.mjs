const H={ 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const t = await (await fetch(`https://www.baigolf.com/course.php?id=8881`, { headers: H })).text();
const i=t.indexOf('_this.courseData = ret.data'); console.log('CTX',t.slice(i-1500,i).replace(/\s+/g,' ').slice(-860));
for (const u of ['course.php?act=course_info&id=8881','course.php?act=course_detail&id=8881']) { const r=await fetch('https://www.baigolf.com/'+u,{headers:H}); const x=await r.text(); console.log(u,r.status,x.length,(x.match(/course_l\w+itude[^,]{0,40}/g)||[]).slice(0,3)); }
console.log('URLS',[...new Set([...t.matchAll(/url\s*:\s*[^,\n]{4,140}/g)].map(m=>m[0]))].join(' ## '));
console.log((await (await fetch('https://www.baigolf.com/robots.txt')).text()).slice(0,300).replace(/\n/g,' / '));
