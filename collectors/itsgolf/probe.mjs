import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const d='2027-01-16';console.log('##',execFileSync('node',['collectors/itsgolf/fetch.mjs','--date',d],{encoding:'utf8'}));
const x=JSON.parse(readFileSync(`data/itsgolf-${d}.json`));console.log('골프장',new Set(x.map(a=>a.courseName)).size);
const r=await fetch(`https://www.itsgolf.co.kr/time/time.getTimeList?searchState=00&searchGolfId=0&dtStart=${d}&dtEnd=${d}&sort=teeupDate&dir=ASC&currentPage=1`,{headers:{'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)'}});const h=await r.text();
console.log('행',(h.match(/data-booking=/g)||[]).length,'마지막 쪽',Math.max(...[...h.matchAll(/currentPage=(\d+)/g)].map(m=>+m[1]),1));
