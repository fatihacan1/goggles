"""Why does the model miss targets in the pro-app test? Splits misses by size and kind, and by reason:
 none = no box near it, loose = a box holds the centre but fits badly, off = a box overlaps but not the centre.
Also draws some misses (red = target, green = the model's boxes). For understanding only: never train on this folder.
Usage: TILE=500 python train/misses.py <checkpoint> <sspro dir> <out dir> [threshold] [per app]"""
import json, os, sys
from collections import Counter, defaultdict
from pathlib import Path
from PIL import Image, ImageDraw
from rfdetr import RFDETRNano
from tiles import predict

def iou(a, b):
    i = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i + 1e-9)

ckpt, d, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
th = float(sys.argv[4]) if len(sys.argv) > 4 else 0.25; per = int(sys.argv[5]) if len(sys.argv) > 5 else 20
model = RFDETRNano(pretrain_weights=ckpt)
why, size, kind, n, nbox = defaultdict(Counter), defaultdict(Counter), defaultdict(Counter), 0, []
for f in sorted((d / 'annotations').glob('*.json')):
    last = None
    for k, r in enumerate(json.loads(f.read_text(encoding='utf8'))[:per]):
        p = d / 'images' / r['img_filename']
        if not p.exists(): continue
        if p != last: img = Image.open(p).convert('RGB'); boxes = [tuple(map(float, b)) for b in predict(model, img, th)[0]]; last = p; nbox.append(len(boxes))
        g = r['bbox']; cx, cy = (g[0] + g[2]) / 2, (g[1] + g[3]) / 2
        hold = [b for b in boxes if b[0] <= cx <= b[2] and b[1] <= cy <= b[3]]
        if any(iou(b, g) >= 0.3 for b in hold): res = 'hit'
        elif hold: res = 'loose ' + ('big' if min((b[2]-b[0])*(b[3]-b[1]) for b in hold) > (g[2]-g[0])*(g[3]-g[1]) else 'small')
        elif any(iou(b, g) > 0.05 for b in boxes): res = 'off'
        else: res = 'none'
        why[f.stem][res] += 1; n += 1
        m = min(g[2] - g[0], g[3] - g[1]); size['<16' if m < 16 else '16-24' if m < 24 else '24-40' if m < 40 else '40-80' if m < 80 else '80+'][res] += 1
        kind[r.get('ui_type')][res] += 1
        if res != 'hit':
            c = (max(0, int(cx - 350)), max(0, int(cy - 250))); im = img.crop((*c, c[0] + 700, c[1] + 500)); dr = ImageDraw.Draw(im)
            for b in boxes: dr.rectangle((b[0] - c[0], b[1] - c[1], b[2] - c[0], b[3] - c[1]), outline=(0, 220, 90))
            dr.rectangle((g[0] - c[0], g[1] - c[1], g[2] - c[0], g[3] - c[1]), outline=(255, 40, 40), width=3)
            im.save(out / f"{f.stem}-{k}-{res.replace(' ', '_')}.jpg")
for t, tab in (('app', why), ('smallest side px', size), ('kind', kind)):
    print('==', t)
    for a, c in tab.items(): print(f'{str(a):26}', f"{c['hit']}/{sum(c.values())}", {k: v for k, v in c.items() if k != 'hit'})
print('ALL', sum(c['hit'] for c in why.values()), '/', n, 'boxes per screen', round(sum(nbox) / len(nbox)))
