import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const r=await fetch('https://www.itsgolf.co.kr/robots.txt',{headers:{'User-Agent':'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)'}});console.log('robots',r.status,(await r.text()).slice(0,400));
for(const d of ['2027-01-10','2027-01-30']){console.log('##',d,execFileSync('node',['collectors/itsgolf/fetch.mjs','--date',d],{encoding:'utf8'}));
const x=JSON.parse(readFileSync(`data/itsgolf-${d}.json`));console.log('골프장',new Set(x.map(a=>a.courseName)).size,JSON.stringify([x[0],x.find(a=>a.kind==='join'),x.at(-1)],null,0));}
