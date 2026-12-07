const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE dtab',h.includes('class="dtab"'),'leave',h.includes('id="leave"'));
