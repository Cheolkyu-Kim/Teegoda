const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE photoCredit',h.includes('SHOW_PHOTO_CREDIT'),'dtab',h.includes('class="dtab"'));
