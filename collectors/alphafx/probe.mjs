const j = await (await fetch('https://open.er-api.com/v6/latest/USD')).json(); console.log('FX ' + j.time_last_update_utc + ' KRW ' + j.rates.KRW + ' THB ' + j.rates.THB);
