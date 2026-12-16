"""Tiled prediction: a big window shrunk to the model's size loses small buttons, so it is also read in overlapping
tiles at closer to native size, and the finds are merged."""
import os
import numpy as np

def _nms(boxes, scores, iou=0.5):
    order = np.argsort(-scores); keep = []
    while len(order):
        i = order[0]; keep.append(i)
        if len(order) == 1: break
        b = boxes[order[1:]]
        x0 = np.maximum(boxes[i, 0], b[:, 0]); y0 = np.maximum(boxes[i, 1], b[:, 1])
        x1 = np.minimum(boxes[i, 2], b[:, 2]); y1 = np.minimum(boxes[i, 3], b[:, 3])
        inter = np.clip(x1 - x0, 0, None) * np.clip(y1 - y0, 0, None)
        a = (boxes[i, 2] - boxes[i, 0]) * (boxes[i, 3] - boxes[i, 1]); ab = (b[:, 2] - b[:, 0]) * (b[:, 3] - b[:, 1])
        order = order[1:][inter / (a + ab - inter + 1e-9) < iou]
    return keep

def predict(model, img, threshold=0.4, tile=None):
    tile = tile or int(os.environ.get('TILE', 1100))
    W, H = img.size
    parts = [(0, 0, W, H)]
    if max(W, H) > tile * 1.2:
        nx, ny = max(1, round(W / tile)), max(1, round(H / tile))
        tw, th = W / nx, H / ny; ox, oy = tw * 0.15, th * 0.15
        for j in range(ny):
            for i in range(nx):
                parts.append((int(max(0, i * tw - ox)), int(max(0, j * th - oy)), int(min(W, (i + 1) * tw + ox)), int(min(H, (j + 1) * th + oy))))
    B, S, C = [], [], []
    for x0, y0, x1, y1 in parts:
        d = model.predict(img.crop((x0, y0, x1, y1)), threshold=threshold)
        for b, s, c in zip(d.xyxy, d.confidence, d.class_id):
            bx = [b[0] + x0, b[1] + y0, b[2] + x0, b[3] + y0]
            # drop boxes cut by a tile edge (the neighbouring tile or the full view has them whole)
            if (x0, y0, x1, y1) != parts[0] and ((b[0] < 2 and x0 > 0) or (b[1] < 2 and y0 > 0) or (b[2] > x1 - x0 - 2 and x1 < W) or (b[3] > y1 - y0 - 2 and y1 < H)):
                continue
            B.append(bx); S.append(float(s)); C.append(int(c))
    if not B: return np.zeros((0, 4)), np.zeros(0), np.zeros(0, int)
    B, S, C = np.array(B), np.array(S), np.array(C)
    k = _nms(B, S); return B[k], S[k], C[k]
