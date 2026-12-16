"""Turns harvested boxes.jsonl folders into an RF-DETR dataset (train/valid/test with COCO json).
Usage: python train/to_coco.py <out dir> <source> [<source> ...]
A source is a folder, or options and a folder: "max=1500,crop=2:data/x"
  max=N    at most N screens of it (random)
  crop=N   also N random cut-outs per big screen, as large as the tiles the model is given when it reads a big window
  train=N  only in the training split, repeated N times (small, precious data); "train*N:" is the same
  valid=1  only in the valid and test splits"""
import json, random, shutil, sys
from pathlib import Path
from PIL import Image

CLASSES = ['button', 'icon', 'link', 'input', 'toggle']

def cutouts(r, n):
    W, H = r['width'], r['height']; out = []
    if max(W, H) < 1000: return out
    for _ in range(n * 4):
        if len(out) == n: break
        w, h = min(W, random.randint(520, 960)), min(H, random.randint(440, 960))
        x, y = random.randint(0, W - w), random.randint(0, H - h); items = []
        for it in r['items']:
            bx, by, bw, bh = it['box']
            x0, y0, x1, y1 = max(bx, x), max(by, y), min(bx + bw, x + w), min(by + bh, y + h)
            if x1 - x0 < 4 or y1 - y0 < 4 or (x1 - x0) * (y1 - y0) < 0.5 * bw * bh: continue
            items.append({'cls': it['cls'], 'box': [x0 - x, y0 - y, x1 - x0, y1 - y0]})
        if len(items) >= 5: out.append({**r, 'width': w, 'height': h, 'items': items, 'cut': (x, y, x + w, y + h)})
    return out

def main():
    out = Path(sys.argv[1]); random.seed(7)
    rows, extra, held = [], [], []
    for arg in sys.argv[2:]:
        opt = {}
        if ':' in arg:
            o, arg = arg.split(':', 1)
            for kv in o.replace('*', '=').split(','): k, v = kv.split('='); opt[k] = int(v)
        s = Path(arg); part = [json.loads(l) for l in (s / 'boxes.jsonl').read_text(encoding='utf8').splitlines()]
        for r in part: r['dir'] = s / 'images'
        if 'max' in opt: random.shuffle(part); part = part[:opt['max']]
        # a screen and its cut-outs stay together, so no split sees another split's screen
        groups = [[r] + cutouts(r, opt.get('crop', 0)) for r in part]
        if 'train' in opt: extra += groups * opt['train']
        elif opt.get('valid'): held += groups
        else: rows += groups
        print(f'{arg}: {len(part)} screens, {sum(map(len, groups))} pictures', flush=True)
    random.shuffle(rows); random.shuffle(held)
    n = len(rows); share = 0.03 if held else 0.08
    cut1, cut2 = int(n * (1 - 2 * share)), int(n * (1 - share)); h = int(len(held) * 0.7)
    for split, groups in (('train', rows[:cut1] + extra), ('valid', rows[cut1:cut2] + held[:h]), ('test', rows[cut2:] + held[h:])):
        d = out / split; d.mkdir(parents=True, exist_ok=True)
        coco = {'images': [], 'annotations': [], 'categories': [{'id': i, 'name': c, 'supercategory': 'ui'} for i, c in enumerate(CLASSES)]}
        aid = i = 0
        for g in groups:
            img = None
            for r in g:
                if 'cut' in r:
                    if img is None: img = Image.open(r['dir'] / r['image']).convert('RGB')
                    name = f"{Path(r['image']).stem}-c{i}.jpg"; img.crop(r['cut']).save(d / name, quality=93)
                else: name = r['image']; shutil.copy2(r['dir'] / r['image'], d / name)
                coco['images'].append({'id': i, 'file_name': name, 'width': r['width'], 'height': r['height']})
                for it in r['items']:
                    x, y, w, h2 = it['box']
                    coco['annotations'].append({'id': aid, 'image_id': i, 'category_id': CLASSES.index(it['cls']), 'bbox': [x, y, w, h2], 'area': w * h2, 'iscrowd': 0}); aid += 1
                i += 1
        (d / '_annotations.coco.json').write_text(json.dumps(coco), encoding='utf8')
        print(split, i, 'images', aid, 'boxes', flush=True)

if __name__ == '__main__':
    main()
