"""Downloads a selection of GroundCUA (ServiceNow, MIT: real screens of 87 desktop apps with many labelled controls
each). Labels come first; screens with few labels are skipped, then the pictures of the kept ones are fetched.
Pro apps (dense toolbars, many small icons) get a bigger share. Safe to stop and start again.
Usage: python harvest/groundcua.py <out dir> <screens per app> <screens per pro app>"""
import json, random, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

REPO = 'https://huggingface.co'
PRO = {'GIMP', 'Krita', 'Inkscape', 'FreeCAD', 'Blender', 'Natron', 'OpenToonz', 'Darktable', 'Scribus', 'QGIS', 'GrassGIS',
       'Shotcut', 'OpenShot', 'Lightworks', 'Audacity', 'MuseScore', 'FontForge', 'OBS Studio', 'Qt Creator', 'draw.io', 'KDevelop'}
MIN_BOXES = 15

def get(url, tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'python-dataset-fetch'}), timeout=60) as r:
                return r.read(), r.headers
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(min(60, 3 * 2 ** i))

def listing(path):
    url = f'{REPO}/api/datasets/ServiceNow/GroundCUA/tree/main/{urllib.parse.quote(path)}?limit=1000'
    out = []
    while url:
        body, head = get(url); out += json.loads(body)
        m = re.search(r'<([^>]+)>;\s*rel="next"', head.get('Link') or ''); url = m.group(1) if m else None
    return out

def fetch(path, dst):
    if dst.exists() and dst.stat().st_size: return True
    try: body, _ = get(f'{REPO}/datasets/ServiceNow/GroundCUA/resolve/main/{urllib.parse.quote(path)}')
    except Exception as e: print('skipped', path[-30:], str(e)[:80], flush=True); return False
    tmp = dst.with_suffix('.part'); tmp.write_bytes(body); tmp.replace(dst); return True

def main():
    out, per, pro = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
    random.seed(5)
    apps = [e['path'].split('/', 1)[1] for e in listing('data') if e['type'] == 'directory']
    total = 0
    with ThreadPoolExecutor(12) as pool:
        for n, app in enumerate(apps):
            safe = re.sub(r'[^\w.-]+', '_', app); d = out / safe; d.mkdir(parents=True, exist_ok=True)
            files = sorted(e['path'] for e in listing('data/' + app) if e['path'].endswith('.json')); random.shuffle(files)
            want = pro if app in PRO else per
            cand = files[:want * 2]
            list(pool.map(lambda f: fetch(f, d / f.rsplit('/', 1)[1]), cand))
            good = []
            for f in cand:
                p = d / f.rsplit('/', 1)[1]
                try:
                    if len(json.loads(p.read_text(encoding='utf8'))) >= MIN_BOXES: good.append(f)
                except Exception: pass
            good = good[:want]
            got = sum(pool.map(lambda f: fetch('images/' + f[5:-5] + '.png', d / (f.rsplit('/', 1)[1][:-5] + '.png')), good))
            total += got; print(f'{n + 1}/{len(apps)} {app}: {got} of {len(files)} screens, {total} in all', flush=True)
    print('done')

if __name__ == '__main__':
    main()
