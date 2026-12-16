"""Makes dark-theme copies of harvested pictures (colours inverted, boxes unchanged): web pages are mostly light,
the desktop apps the model must read are mostly dark. Usage: python train/invert.py <out dir> <harvest dir> [...]"""
import json, sys
from pathlib import Path
from PIL import Image, ImageOps
out = Path(sys.argv[1]); (out / 'images').mkdir(parents=True, exist_ok=True)
n = 0
with open(out / 'boxes.jsonl', 'w', encoding='utf8') as f:
    for s in map(Path, sys.argv[2:]):
        for line in (s / 'boxes.jsonl').read_text(encoding='utf8').splitlines():
            r = json.loads(line); im = Image.open(s / 'images' / r['image']).convert('RGB')
            if sum(im.convert('L').resize((32, 32)).getdata()) / 1024 < 110: continue  # already dark
            name = 'inv-' + r['image']; ImageOps.invert(im).save(out / 'images' / name)
            r['image'] = name; f.write(json.dumps(r) + '\n'); n += 1
print(n, 'dark copies')
