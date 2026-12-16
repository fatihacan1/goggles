"""Pro-app test on ScreenSpot-Pro (MIT; Photoshop, Unreal, Illustrator, Premiere, AutoCAD, ...): each picture has one
target control. It counts as found when one of the model's boxes holds the target's centre and overlaps it well
(IoU >= 0.3), so an agent could click it by number. Never train on this folder.
Usage: python train/eval_pro.py <checkpoint> <sspro dir> [threshold] [per app]"""
import json, sys, time
from collections import defaultdict
from pathlib import Path
from PIL import Image
from rfdetr import RFDETRNano
from tiles import predict

def iou(a, b):
    iw = max(0, min(a[2], b[2]) - max(a[0], b[0])); ih = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    i = iw * ih; u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i
    return i / u if u else 0

ckpt, d = sys.argv[1], Path(sys.argv[2]); th = float(sys.argv[3]) if len(sys.argv) > 3 else 0.25
per = int(sys.argv[4]) if len(sys.argv) > 4 else 20
# SKIP=20: score the targets that were never looked at while improving the model
skip = int(__import__('os').environ.get('SKIP', 0))
model = RFDETRNano(pretrain_weights=ckpt)
hits, tot, cache = defaultdict(int), defaultdict(int), {}
for f in sorted((d / 'annotations').glob('*.json')):
    for r in json.loads(f.read_text(encoding='utf8'))[skip:skip + per]:
        p = d / 'images' / r['img_filename']
        if not p.exists(): continue
        if p not in cache:
            cache.clear(); cache[p] = predict(model, Image.open(p).convert('RGB'), th, int(__import__('os').environ.get('TILE', 1100)))[0]
        boxes = cache[p]; g = r['bbox']; cx, cy = (g[0] + g[2]) / 2, (g[1] + g[3]) / 2
        ok = any(b[0] <= cx <= b[2] and b[1] <= cy <= b[3] and iou(b, g) >= 0.3 for b in boxes)
        app = r['application'] if 'application' in r else f.stem
        hits[app] += ok; tot[app] += 1
for a in sorted(tot): print(f'{a:20} {hits[a]}/{tot[a]}  {hits[a] / tot[a]:.0%}')
print(f"ALL: {sum(hits.values())}/{sum(tot.values())}  {sum(hits.values()) / sum(tot.values()):.0%}")
