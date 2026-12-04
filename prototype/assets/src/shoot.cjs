const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();
p.on('console',m=>console.log('C',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
for(const spec of process.argv.slice(2)){const [m,w,h]=spec.split(':');
await p.goto(`http://localhost:8797/index.html?m=${m}&w=${w}&h=${h}&dpr=2`);await p.waitForFunction('window.DONE',null,{timeout:170000});
const d=await p.evaluate('window.DONE');fs.writeFileSync(`/tmp/r3/out-${m}-${w}.png`,Buffer.from(d.split(',')[1],'base64'));console.log('ok',m)}
await b.close()})();
