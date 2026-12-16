"""Turns harvested boxes.jsonl folders into an RF-DETR dataset (train/valid/test with COCO json).
Usage: python train/to_coco.py <out dir> <harvest dir> [<harvest dir> ...]"""
import json, random, shutil, sys
from pathlib import Path

CLASSES = ['button', 'icon', 'link', 'input', 'toggle']

def main():
    out = Path(sys.argv[1])
    rows, extra = [], []
    for arg in sys.argv[2:]:
        # "train*N:<dir>" puts a folder only in the training split, repeated N times (small, precious data)
        rep = 0
        if arg.startswith('train*'):
            rep, arg = int(arg[6:arg.index(':')]), arg[arg.index(':') + 1:]
        s = Path(arg)
        for line in (s / 'boxes.jsonl').read_text(encoding='utf8').splitlines():
            r = json.loads(line); r['dir'] = s / 'images'
            (extra.extend([r] * rep) if rep else rows.append(r))
    random.seed(7); random.shuffle(rows)
    n = len(rows); cut1, cut2 = int(n * 0.85), int(n * 0.93)
    for split, part in (('train', rows[:cut1] + extra), ('valid', rows[cut1:cut2]), ('test', rows[cut2:])):
        d = out / split; d.mkdir(parents=True, exist_ok=True)
        coco = {'images': [], 'annotations': [], 'categories': [{'id': i, 'name': c, 'supercategory': 'ui'} for i, c in enumerate(CLASSES)]}
        aid = 0
        for i, r in enumerate(part):
            shutil.copy2(r['dir'] / r['image'], d / r['image'])
            coco['images'].append({'id': i, 'file_name': r['image'], 'width': r['width'], 'height': r['height']})
            for it in r['items']:
                x, y, w, h = it['box']
                coco['annotations'].append({'id': aid, 'image_id': i, 'category_id': CLASSES.index(it['cls']), 'bbox': [x, y, w, h], 'area': w * h, 'iscrowd': 0}); aid += 1
        (d / '_annotations.coco.json').write_text(json.dumps(coco), encoding='utf8')
        print(split, len(part), 'images', aid, 'boxes')

if __name__ == '__main__':
    main()
