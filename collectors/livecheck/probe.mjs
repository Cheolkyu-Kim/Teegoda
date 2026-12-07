const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('LIVE loc2',h.includes('loc loc2'),'dupTag',h.includes("'평소보다 싼 티타임 있음'"),'photo',h.includes('SHOW_PHOTO_CREDIT'));
