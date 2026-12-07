const h=await (await fetch('https://teegoda.com/?v='+Date.now())).text();
console.log('status ok','badge',h.includes('class="sb ${sk}"'),'usual',h.includes("평소보다 싸게 나온 티타임"));
