// 수집기 결과(data/*.json)를 프로토타입이 읽는 하나의 가벼운 JSON으로 합칩니다.
// 사용법: node scripts/build-prototype-data.mjs --date 2026-12-05 --in data --out prototype/data
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), [])
);
const inDir = args.in ?? 'data';
const outDir = args.out ?? 'prototype/data';
const date = args.date;

const files = (await readdir(inDir, { recursive: true })).filter((f) => f.endsWith('.json') && !/raw-sample|courses/.test(f));
const courses = new Map();
const add = (key, base, offer) => {
  if (!courses.has(key)) courses.set(key, { ...base, offers: [] });
  courses.get(key).offers.push(offer);
};

for (const f of files) {
  const rows = JSON.parse(await readFile(path.join(inDir, f), 'utf8'));
  if (!Array.isArray(rows)) continue;
  for (const r of rows) {
    if (date && r.playDate && r.playDate !== date) continue;
    if (!(Number(r.priceKrw ?? r.priceJpy) > 0)) continue;
    if (r.source === 'teescanner') {
      add(`kr-ts-${r.courseId}`, { country: 'KR', name: r.courseName, area: r.area, rating: r.rating, lat: r.lat, lng: r.lng }, {
        site: '티스캐너', time: r.teeTime, price: r.priceKrw, list: r.listPriceKrw, cur: 'KRW', layout: r.courseLayout, caddie: r.caddie, url: r.reserveUrl,
      });
    } else if (r.source === 'official') {
      add(`kr-of-${r.courseId}`, { country: 'KR', name: r.courseName, area: r.area }, {
        site: '공식 홈페이지', time: r.teeTime, price: r.priceKrw, list: r.listPriceKrw, cur: 'KRW', layout: r.courseLayout, url: r.reserveUrl,
      });
    } else if (r.source === 'rakuten-gora') {
      add(`jp-gora-${r.courseId}`, { country: 'JP', name: r.courseName, area: r.area, rating: r.rating, lat: r.lat, lng: r.lng, image: r.imageUrl }, {
        site: '楽天GORA', time: r.teeTime, price: r.priceJpy, cur: 'JPY', plan: r.planName, caddie: r.caddie, lunch: r.lunch, url: r.reserveUrl,
      });
    }
  }
}

const list = [...courses.entries()].map(([id, c]) => {
  c.offers.sort((a, b) => (a.price ?? 1e12) - (b.price ?? 1e12));
  return { id, ...c, minPrice: c.offers[0]?.price ?? null, offerCount: c.offers.length, offers: c.offers.slice(0, 60) };
});
await mkdir(outDir, { recursive: true });
const out = path.join(outDir, `real-${date ?? 'all'}.json`);
await writeFile(out, JSON.stringify({ date, builtAt: new Date().toISOString(), courses: list }));
const by = list.reduce((m, c) => ((m[c.country] = (m[c.country] ?? 0) + 1), m), {});
console.log(`골프장 ${list.length}곳 (${JSON.stringify(by)}), 상품 ${list.reduce((s, c) => s + c.offerCount, 0)}건 → ${out}`);
