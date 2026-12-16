"""Turns OS-Atlas desktop screenshots (Apache-2.0) into a harvest folder (images + boxes.jsonl).
OS-Atlas lists only some of the controls on each screen, and a missing box would teach the model to ignore a real
button. So the current model reads every picture too, and what it finds with high confidence where OS-Atlas has
nothing is added. Usage:
  python train/from_osatlas.py <labels.json> <image dir> <out dir> <how many> <checkpoint> [threshold]"""
import json, random, shutil, sys
from pathlib import Path
from PIL import Image
from rfdetr import RFDETRNano
from tiles import predict

CLASSES = ['button', 'icon', 'link', 'input', 'toggle']
# macOS (AX roles) and Linux (AT-SPI roles) -> what kind of control it is; anything else (text, groups) is dropped
KIND = {
    'AXButton': 'btn', 'AXPopUpButton': 'btn', 'AXDockItem': 'btn', 'AXDisclosureTriangle': 'btn', 'AXMenuButton': 'btn',
    'AXMenuItem': 'btn', 'AXMenuBarItem': 'btn', 'AXTab': 'btn', 'AXLink': 'link',
    'AXTextField': 'input', 'AXComboBox': 'input', 'AXTextArea': 'input', 'AXIncrementor': 'input', 'AXSearchField': 'input',
    'AXCheckBox': 'toggle', 'AXRadioButton': 'toggle', 'AXSwitch': 'toggle',
    'push-button': 'btn', 'toggle-button': 'btn', 'menu': 'btn', 'menu-item': 'btn', 'page-tab': 'btn', 'list-item': 'btn',
    'tree-item': 'btn', 'icon': 'btn', 'link': 'link', 'combo-box': 'input', 'text': 'input', 'entry': 'input',
    'spin-button': 'input', 'password-text': 'input', 'check-box': 'toggle', 'radio-button': 'toggle',
    'check-menu-item': 'toggle', 'radio-menu-item': 'toggle',
}

def iou(a, b):
    iw = max(0, min(a[2], b[2]) - max(a[0], b[0])); ih = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    i = iw * ih; u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i
    return i / u if u else 0

def main():
    labels, imgdir, out, n, ckpt = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    th = float(sys.argv[6]) if len(sys.argv) > 6 else 0.5
    rows = json.loads(Path(labels).read_text(encoding='utf8'))
    random.seed(11); random.shuffle(rows)
    model = RFDETRNano(pretrain_weights=ckpt)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    made = added = 0
    with open(out / 'boxes.jsonl', 'a', encoding='utf8') as f:
        for r in rows:
            if made >= n: break
            src = imgdir / r['img_filename']
            if not src.exists(): continue
            try: img = Image.open(src).convert('RGB')
            except Exception: continue
            W, H = img.size
            items, boxes = [], []
            for e in r['elements']:
                kind = KIND.get(e.get('data_type'), 'btn' if 'data_type' not in e else None)
                if not kind: continue
                x0, y0, x1, y1 = e['bbox']
                x0, y0, x1, y1 = max(0, x0 * W), max(0, y0 * H), min(W, x1 * W), min(H, y1 * H)
                w, h = x1 - x0, y1 - y0
                if w < 6 or h < 6 or w > W * 0.9 or h > H * 0.6: continue
                named = bool((e.get('instruction') or '').strip())
                cls = ('icon' if (w <= 48 and h <= 48) or not named else 'button') if kind == 'btn' else kind
                items.append({'cls': cls, 'box': [round(x0, 1), round(y0, 1), round(w, 1), round(h, 1)]}); boxes.append((x0, y0, x1, y1))
            if not items: continue
            pb, ps, pc = predict(model, img, th)
            for b, c in zip(pb, pc):
                b = tuple(float(v) for v in b)
                if any(iou(b, g) > 0.3 for g in boxes): continue
                boxes.append(b); added += 1
                items.append({'cls': CLASSES[int(c)], 'box': [round(b[0], 1), round(b[1], 1), round(b[2] - b[0], 1), round(b[3] - b[1], 1)]})
            name = 'osa-' + src.stem + '.jpg'
            img.save(out / 'images' / name, quality=92)
            f.write(json.dumps({'image': name, 'width': W, 'height': H, 'items': items}) + '\n')
            made += 1
            if made % 200 == 0: print(f'{made}/{n} screens, {added} boxes added by the model', flush=True)
    print(f'done: {made} screens, {added} boxes added by the model')

if __name__ == '__main__':
    main()
