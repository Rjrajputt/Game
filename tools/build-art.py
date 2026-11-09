#!/usr/bin/env python3
"""Rebuilds public/art from the saved sources in /home/user (gen/, gen/new/, assets-src/ and the old art zips).
Run from velvet-pilot:  python3 tools/build-art.py   (public/art is not kept by workspace snapshots, so rebuild when needed)"""
import os, shutil, glob, zipfile
from PIL import Image
H = '/home/user'; OUT = H + '/velvet-pilot/public/art'
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + '/av')
for z in ['Velvet-Update-v14.zip', 'Velvet-OptikLink-Upload.zip', 'Velvet-Art-2of3.zip', 'V18-2-Tiger.zip', 'V18-3-Buffalo.zip', 'V18-4-Forest.zip']:
    with zipfile.ZipFile(f'{H}/{z}') as zf:
        for n in zf.namelist():
            if n.startswith('public/art/') and n.endswith('.jpg') and n.count('/') == 2:
                open(f'{OUT}/{os.path.basename(n)}', 'wb').write(zf.read(n))
def save(im, name, size=None):
    im = im.convert('RGB')
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(f'{OUT}/{name}', quality=86, optimize=True)
def cover(im, w, h, ay=0.5):
    r = w / h; iw, ih = im.size
    if iw / ih > r: nw = int(ih * r); x = (iw - nw) // 2; im = im.crop((x, 0, x + nw, ih))
    else: nh = int(iw / r); y = int((ih - nh) * ay); im = im.crop((0, y, iw, y + nh))
    return im.resize((w, h), Image.LANCZOS)
for slot in ['dragon', 'safari', 'tiger', 'buffalo', 'forest', 'egypt']:
    for n in range(2, 8):
        if slot == 'buffalo' and n > 5: continue
        save(Image.open(f'{H}/gen/{slot}-{n}.jpg'), f'sym-{slot}-{n}.jpg', (256, 256))
    save(Image.open(f'{H}/gen/{slot}-bg.jpg'), f'{slot}.jpg', (1280, 714))
for i in range(1, 11): save(Image.open(f'{H}/gen/av/{i:02d}.jpg'), f'av/{i}.jpg', (256, 256))
for n in ['sym-jackpot', 'sym-buffalo-gold', 'sym-buffalo-wild2', 'sym-buffalo-free2']:
    im = Image.open(f'{H}/gen/new/{n}.jpg').convert('RGB'); w, h = im.size; m = int(w * 0.06)
    save(im.crop((m, m, w - m, h - m)), n + '.jpg', (256, 256))
for s in ['dragon', 'safari']: save(cover(Image.open(f'{H}/assets-src/wide-{s}.jpg'), 1000, 278), f'banner-{s}.jpg')
save(cover(Image.open(f'{H}/gen/new/banner-egypt.jpg'), 1000, 278, 0.05), 'banner-egypt.jpg'); save(cover(Image.open(f'{H}/gen/new/tile-egypt.jpg'), 360, 645), 'tile-egypt.jpg')
save(cover(Image.open(f'{H}/assets-src/l4-backdrop.jpg'), 1280, 714), 'login-bg.jpg')
print('art files:', len(os.listdir(OUT)))
