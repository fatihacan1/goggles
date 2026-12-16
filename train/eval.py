"""Scores a model on windows harvested with `bellyflop dump` (Windows' own list is the answer key).
Counts a find as right when it overlaps a real clickable thing by IoU >= 0.5, whatever its class.
Usage: python train/eval.py <checkpoint> <dump dir> [threshold]"""
import json, sys, time
from pathlib import Path
from PIL import Image, ImageDraw
from rfdetr import RFDETRNano
import os
from tiles import predict

def iou(a, b):
    ax0, ay0, ax1, ay1 = a; bx0, by0, bx1, by1 = b
    iw = max(0, min(ax1, bx1) - max(ax0, bx0)); ih = max(0, min(ay1, by1) - max(ay0, by0))
    inter = iw * ih; u = (ax1 - ax0) * (ay1 - ay0) + (bx1 - bx0) * (by1 - by0) - inter
    return inter / u if u else 0

ckpt, d = sys.argv[1], Path(sys.argv[2]); th = float(sys.argv[3]) if len(sys.argv) > 3 else 0.4
model = RFDETRNano(pretrain_weights=ckpt)
tp_all = fp_all = fn_all = 0
for line in (d / 'boxes.jsonl').read_text(encoding='utf8').splitlines():
    r = json.loads(line)
    img = Image.open(d / 'images' / r['image']).convert('RGB')
    gt = [(x, y, x + w, y + h) for x, y, w, h in (it['box'] for it in r['items'])]
    tiled = os.environ.get('TILES') == '1'
    run = (lambda: predict(model, img, th)[0]) if tiled else (lambda: model.predict(img, threshold=th).xyxy)
    run()
    t = time.time(); boxes = run(); ms = (time.time() - t) * 1000
    pred = [tuple(map(float, b)) for b in boxes]
    used = set(); tp = 0
    for p in sorted(pred, key=lambda b: -1):
        best, bi = 0, -1
        for i, g in enumerate(gt):
            if i in used: continue
            v = iou(p, g)
            if v > best: best, bi = v, i
        if best >= 0.5: used.add(bi); tp += 1
    fp, fn = len(pred) - tp, len(gt) - tp
    tp_all += tp; fp_all += fp; fn_all += fn
    dr = ImageDraw.Draw(img)
    for i, g in enumerate(gt):
        if i not in used: dr.rectangle(g, outline=(255, 40, 40), width=2)
    for p in pred: dr.rectangle(p, outline=(0, 220, 120), width=2)
    img.save(d / ('eval-' + r['image']))
    P = tp / max(1, tp + fp); R = tp / max(1, tp + fn)
    print(f"{r['app'][:60]:60}  found {tp}/{len(gt)} real ({R:.0%}), right {P:.0%}, {ms:.0f} ms")
P = tp_all / max(1, tp_all + fp_all); R = tp_all / max(1, tp_all + fn_all)
print(f"ALL: recall {R:.0%}  precision {P:.0%}  F1 {2*P*R/max(1e-9,P+R):.0%}")
