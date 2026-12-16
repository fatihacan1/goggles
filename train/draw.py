"""Draws the harvested boxes on a few pictures to check them. Usage: python train/draw.py <harvest dir> [n]"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
COL = {'button': (255, 120, 0), 'icon': (0, 200, 255), 'link': (120, 255, 0), 'input': (255, 0, 200), 'toggle': (255, 255, 0)}
d = Path(sys.argv[1]); n = int(sys.argv[2]) if len(sys.argv) > 2 else 3
rows = [json.loads(l) for l in (d / 'boxes.jsonl').read_text(encoding='utf8').splitlines()][-n:]
for r in rows:
    im = Image.open(d / 'images' / r['image']).convert('RGB'); dr = ImageDraw.Draw(im)
    for it in r['items']:
        x, y, w, h = it['box']; dr.rectangle([x, y, x + w, y + h], outline=COL[it['cls']], width=2)
    out = d / ('check-' + r['image']); im.save(out); print(out)
