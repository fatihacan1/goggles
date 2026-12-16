"""Takes some pictures out of OS-Atlas' Windows archive without joining its 71 GB of parts first: the parts are read
as one file. Usage: python train/osatlas_win.py <parts dir> <labels.json> <out dir> <how many>"""
import io, json, random, sys, zipfile
from pathlib import Path

class Joined(io.RawIOBase):
    def __init__(self, paths):
        self.f = [open(p, 'rb') for p in paths]; self.sizes = [p.stat().st_size for p in paths]; self.pos = 0
        self.total = sum(self.sizes)
    def seekable(self): return True
    def readable(self): return True
    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.total + off
        return self.pos
    def tell(self): return self.pos
    def readinto(self, b):
        want, got, start = len(b), 0, 0
        for f, s in zip(self.f, self.sizes):
            if self.pos < start + s and got < want:
                f.seek(self.pos - start); chunk = f.read(min(want - got, start + s - self.pos))
                b[got:got + len(chunk)] = chunk; got += len(chunk); self.pos += len(chunk)
            start += s
        return got

parts, labels, out, n = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3]), int(sys.argv[4])
z = zipfile.ZipFile(io.BufferedReader(Joined(sorted(parts.glob('windows_image_a?'))), 1 << 20))
names = {Path(i.filename).name: i for i in z.infolist() if not i.is_dir()}
rows = json.loads(Path(labels).read_text(encoding='utf8'))
random.seed(5); random.shuffle(rows)
out.mkdir(parents=True, exist_ok=True); made = 0
for r in rows:
    if made >= n: break
    i = names.get(r['img_filename'])
    if not i: continue
    (out / r['img_filename']).write_bytes(z.read(i)); made += 1
print('took', made, 'of', len(names), 'pictures')
