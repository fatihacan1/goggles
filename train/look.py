"""Runs a trained model on a screenshot and prints the clickable things it finds, and saves a picture with the boxes.
Usage: python train/look.py <checkpoint.pth> <image> [threshold]"""
import sys, time
from PIL import Image, ImageDraw
from rfdetr import RFDETRNano

CLASSES = ['button', 'icon', 'link', 'input', 'toggle']

def main():
    ckpt, img_path = sys.argv[1], sys.argv[2]
    th = float(sys.argv[3]) if len(sys.argv) > 3 else 0.4
    model = RFDETRNano(pretrain_weights=ckpt)
    img = Image.open(img_path).convert('RGB')
    model.predict(img, threshold=th)  # warm up
    t = time.time(); det = model.predict(img, threshold=th); ms = (time.time() - t) * 1000
    draw = ImageDraw.Draw(img)
    for i, (box, cid, conf) in enumerate(zip(det.xyxy, det.class_id, det.confidence)):
        x0, y0, x1, y1 = [int(v) for v in box]
        name = CLASSES[cid] if cid < len(CLASSES) else str(cid)
        print(f'[{i+1}] {name} ({(x0+x1)//2},{(y0+y1)//2}) {conf:.2f}')
        draw.rectangle([x0, y0, x1, y1], outline=(255, 120, 0), width=2)
        draw.text((x0 + 2, y0 + 1), f'{i+1}', fill=(255, 120, 0))
    out = img_path.rsplit('.', 1)[0] + '.boxes.png'
    img.save(out)
    print(f'{len(det.xyxy)} things in {ms:.0f} ms -> {out}')

if __name__ == '__main__':
    main()
