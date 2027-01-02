// 브랜치의 패키지 수집기로 한진·노랑만 모아 호텔 영문 정보가 잡히는지 확인(로그만).
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const br = process.argv[2] || 'claude/pkg-hotel-en';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
execSync(`git fetch -q origin ${br} && git checkout FETCH_HEAD -- collectors/packages`, { stdio: 'inherit' });
execSync('node collectors/packages/fetch.mjs /tmp/p.json', { stdio: 'inherit', env: { ...process.env, PKG_ONLY: '한진관광,노랑풍선' }, timeout: 40 * 60e3 });
const j = JSON.parse(readFileSync('/tmp/p.json', 'utf8'));
const out = j.items.filter((x) => x.hotelInfo && x.hotelInfo.length).map((x) => [x.seller, x.country, x.title.slice(0, 30), x.url, x.hotelInfo]);
console.log('HEN ' + out.length + ' / ' + j.items.length);
console.log('HENJSON ' + JSON.stringify(out));
