"""Turns downloaded GroundCUA screens (harvest/groundcua.py) into harvest folders (images + boxes.jsonl).
Its labels are made by people and dense, but also hold things nobody clicks (the mouse pointer, scroll bars, plain
information, whole panels): those are cut. The current model names the class where it agrees with a label and adds
what it is sure about where people left a gap. Some apps go to a separate folder, used only to validate.
Usage: python train/from_groundcua.py <groundcua dir> <out dir> <valid out dir> <checkpoint> [threshold]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from rfdetr import RFDETRNano
from tiles import predict

CLASSES = ['button', 'icon', 'link', 'input', 'toggle']
VALID = {'Inkscape', 'Natron', 'Shotcut', 'Geany', 'LibreOffice_Draw', 'Zulip', 'Nemo'}
DROP_TEXT = ('cursor', 'mouse', 'pointer', 'scroll', 'taskbar', 'ruler', 'canvas', 'workspace')

def ious(b, B):
    iw = np.clip(np.minimum(b[2], B[:, 2]) - np.maximum(b[0], B[:, 0]), 0, None)
    ih = np.clip(np.minimum(b[3], B[:, 3]) - np.maximum(b[1], B[:, 1]), 0, None)
    i = iw * ih
    return i / ((b[2] - b[0]) * (b[3] - b[1]) + (B[:, 2] - B[:, 0]) * (B[:, 3] - B[:, 1]) - i + 1e-9)

def clean(rows, W, H):
    k = max(1.0, H / 1080)  # rough display scale
    out = []
    for e in rows:
        text, cat = (e.get('text') or '').strip().lower(), e.get('category') or ''
        if cat == 'Information Display' or any(t in text for t in DROP_TEXT): continue
        try: x0, y0, x1, y1 = (float(v) for v in e['bbox'])
        except Exception: continue
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        w, h = x1 - x0, y1 - y0
        if w < 6 or h < 6 or h > 110 * k or w > W * 0.5 or w * h > W * H * 0.02: continue
        if (w > 20 * h) or (h > 3.5 * w): continue  # scroll bars, splitters
        s = 48 * k
        if 'check' in text and 'box' in text or 'radio' in text: cls = 'toggle'
        elif w <= s and h <= s: cls = 'icon'
        elif cat == 'Input Elements' and w > 2.5 * h: cls = 'input'
        else: cls = 'button'
        out.append([(x0, y0, x1, y1), cls])
    out.sort(key=lambda r: (r[0][2] - r[0][0]) * (r[0][3] - r[0][1]))
    keep = []
    for r in out:  # the same thing labelled twice
        if keep and ious(r[0], np.array([q[0] for q in keep])).max() > 0.6: continue
        keep.append(r)
    return keep

def main():
    src, outs = Path(sys.argv[1]), [Path(sys.argv[2]), Path(sys.argv[3])]
    model = RFDETRNano(pretrain_weights=sys.argv[4]); th = float(sys.argv[5]) if len(sys.argv) > 5 else 0.6
    for o in outs: (o / 'images').mkdir(parents=True, exist_ok=True)
    files = [open(o / 'boxes.jsonl', 'w', encoding='utf8') for o in outs]
    made = human = added = 0
    for p in sorted(src.glob('*/*.png')):
        try:
            img = Image.open(p).convert('RGB'); rows = json.loads(p.with_suffix('.json').read_text(encoding='utf8'))
        except Exception as e: print('bad', p.name[:12], e, flush=True); continue
        W, H = img.size; items = clean(rows, W, H)
        if len(items) < 10: continue
        human += len(items)
        pb, ps, pc = predict(model, img, th, 700)
        B = np.array([r[0] for r in items])
        for b, c in zip(pb, pc):
            v = ious(b, B); j = int(v.argmax())
            if v[j] > 0.5: items[j][1] = CLASSES[int(c)]; continue
            # only real gaps: nothing labelled touches this box
            ix = np.clip(np.minimum(b[2], B[:, 2]) - np.maximum(b[0], B[:, 0]), 0, None) * np.clip(np.minimum(b[3], B[:, 3]) - np.maximum(b[1], B[:, 1]), 0, None)
            if ix.max() > 0.1 * (b[2] - b[0]) * (b[3] - b[1]): continue
            items.append([tuple(float(x) for x in b), CLASSES[int(c)]]); added += 1
        v = int(p.parent.name in VALID); name = f'gc-{p.parent.name}-{p.stem[:16]}.jpg'
        img.save(outs[v] / 'images' / name, quality=93)
        files[v].write(json.dumps({'image': name, 'width': W, 'height': H, 'app': p.parent.name, 'items': [
            {'cls': c, 'box': [round(b[0], 1), round(b[1], 1), round(b[2] - b[0], 1), round(b[3] - b[1], 1)]} for b, c in items]}) + '\n')
        made += 1
        if made % 200 == 0: print(f'{made} screens, {human} boxes by people, {added} added by the model', flush=True)
    for f in files: f.close()
    print(f'done: {made} screens, {human} boxes by people, {added} added by the model')

if __name__ == '__main__':
    main()
