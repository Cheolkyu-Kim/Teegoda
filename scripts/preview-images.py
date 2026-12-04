"""미리보기(Claude 아티팩트)용 골프장 사진 묶음 만들기.

아티팩트 화면은 다른 사이트 사진을 직접 불러올 수 없어서, 사이트에 쓰는 사진을 작게 줄여
data: URI 로 JSON 파일 몇 개에 묶어 둡니다. teegoda.com 은 이 파일 없이 원래 사진 주소를 그대로 씁니다.

사용: python3 scripts/preview-images.py <site/days 폴더> <출력 폴더>
"""
import base64, glob, io, json, os, sys, time, urllib.request
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
urls = []
for f in sorted(glob.glob(os.path.join(src, 'real-*.json'))):
    for c in json.load(open(f))['courses']:
        u = c.get('image') or ''
        if u.startswith('https://') and u not in urls:
            urls.append(u)
print('사진', len(urls), '장')

packs, cur, size, n_ok = [], {}, 0, 0
def flush():
    global cur, size
    if cur:
        name = f'pack-{len(packs)}.json'
        json.dump(cur, open(os.path.join(out, name), 'w'), separators=(',', ':'))
        packs.append(name); cur, size = {}, 0

for i, u in enumerate(urls):
    try:
        req = urllib.request.Request(u, headers={'User-Agent': 'TeegodaPreview/1.0'})
        b = urllib.request.urlopen(req, timeout=20).read()
        im = Image.open(io.BytesIO(b)).convert('RGB')
        if im.width < 60:  # 빈 이미지(10x10 등)는 넣지 않습니다
            continue
        im.thumbnail((360, 270))
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=62)
        d = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
        cur[u] = d; size += len(d); n_ok += 1
        if size > 4_000_000:
            flush()
    except Exception as e:
        print('건너뜀', u, type(e).__name__)
    time.sleep(0.15)
    if i % 200 == 0:
        print(i, '/', len(urls))
flush()
json.dump({'packs': packs}, open(os.path.join(out, 'index.json'), 'w'))
print('완료', n_ok, '장,', len(packs), '묶음')
