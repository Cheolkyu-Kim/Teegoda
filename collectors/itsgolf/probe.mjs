const r=await fetch('https://www.itsgolf.co.kr/robots.txt',{headers:{'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)'}});
console.log('ROBOTS',r.status,r.headers.get('last-modified'),r.headers.get('server'));console.log(await r.text());console.log('ROBOTS-END');
