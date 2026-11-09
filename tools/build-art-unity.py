"""Builds the art for the two Unity-asset slots (Crowns of Kemet, Rock Climber) from the extracted .unitypackage files.
Source folder: /home/user/assets-src/unity/x_egypt and x_rock (extracted from the packages). Output: public/art/*.jpg
Licences: Retro Style Games licence (commercial use, modification allowed, no redistribution of the unmodified assets) and the Unity Asset Store EULA."""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
H = '/home/user'; U = H + '/assets-src/unity'
E = U + '/x_egypt/Assets/RetroStyle Games/Crowns of Kemet (FREE)/Sprites/'
R = U + '/x_rock/Assets/Rock climber slot game kit/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art'); os.makedirs(OUT, exist_ok=True)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
def load(p): return Image.open(p).convert('RGBA')
def save(im, name, size=None, q=86):
    im = im.convert('RGB')
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(f'{OUT}/{name}', quality=q, optimize=True)
def cover(im, w, h, ax=.5, ay=.5):
    r = w / h; iw, ih = im.size
    if iw / ih > r: nw = int(ih * r); x = int((iw - nw) * ax); im = im.crop((x, 0, x + nw, ih))
    else: nh = int(iw / r); y = int((ih - nh) * ay); im = im.crop((0, y, iw, y + nh))
    return im.resize((w, h), Image.LANCZOS)
def tile_on(bg, sprite, size=256):
    b = Image.new('RGBA', sprite.size, bg); b.alpha_composite(sprite); return b.resize((size, size), Image.LANCZOS)
def rrect(size, col, rim, radius, rimw, scale=4):
    w, h = size; im = Image.new('RGBA', (w * scale, h * scale), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w * scale - 1, h * scale - 1), radius * scale, fill=rim)
    d.rounded_rectangle((rimw * scale, rimw * scale, (w - rimw) * scale - 1, (h - rimw) * scale - 1), (radius - rimw) * scale, fill=col)
    return im.resize((w, h), Image.LANCZOS)
def label(im, text, fill=(255, 226, 122), y=.80, size=.2):
    d = ImageDraw.Draw(im); w, h = im.size; f = ImageFont.truetype(FONT, int(h * size)); tw = d.textlength(text, font=f)
    d.text(((w - tw) / 2, h * y), text, font=f, fill=fill, stroke_width=max(2, h // 60), stroke_fill=(40, 12, 0)); return im
def fit(sp, w=None, h=None):
    s = sp.size; k = min((w or 9e9) / s[0], (h or 9e9) / s[1]); return sp.resize((max(1, int(s[0] * k)), max(1, int(s[1] * k))), Image.LANCZOS)
def paste(base, sp, x, y, anchor='lt'):
    if anchor[0] == 'c': x -= sp.size[0] // 2
    if anchor[0] == 'r': x -= sp.size[0]
    if anchor[1] == 'c': y -= sp.size[1] // 2
    if anchor[1] == 'b': y -= sp.size[1]
    base.alpha_composite(sp, (int(x), int(y)))
def shadow(sp, blur=18, op=150):
    a = sp.split()[3].point(lambda v: v * op // 255); sh = Image.new('RGBA', sp.size, (0, 0, 0, 0)); sh.putalpha(a)
    pad = blur * 3; big = Image.new('RGBA', (sp.size[0] + pad * 2, sp.size[1] + pad * 2), (0, 0, 0, 0)); big.alpha_composite(sh, (pad, pad)); return big.filter(ImageFilter.GaussianBlur(blur)), pad

# ================= Crowns of Kemet =================
def kemet():
    sym = lambda n: load(E + f'symbols/high/{n}.png')
    for n, f in ((2, 'high_scarab'), (3, 'high_necklace'), (4, 'high_ankh'), (5, 'high_eye')):
        save(tile_on((20, 10, 6, 255), sym(f)), f'sym-kemet-{n}.jpg', (256, 256))
    # wild: pyramid crown on a royal-purple tile with a gold rim
    t = rrect((1024, 1024), (58, 20, 92, 255), (230, 178, 64, 255), 150, 22); wd = fit(load(E + 'symbols/wild/wild.png'), 920, 920); paste(t, wd, 512, 530, 'cc')
    b = Image.new('RGBA', t.size, (20, 10, 6, 255)); b.alpha_composite(t); save(b, 'sym-kemet-6.jpg', (256, 256))
    # free spins: turquoise lotus on a deep-blue tile
    lot = load(E + 'popups/big_win_decor.png'); lot = fit(lot, 760, 700)
    t = rrect((1024, 1024), (12, 44, 82, 255), (230, 178, 64, 255), 150, 22); paste(t, lot, 512, 450, 'cc'); label(t, 'FREE', y=.72, size=.2)
    b = Image.new('RGBA', t.size, (20, 10, 6, 255)); b.alpha_composite(t); save(b, 'sym-kemet-7.jpg', (256, 256))
    # scene: pyramid at dusk, Anubis on the right, lotus and glow on the left
    bg = cover(load(E + 'background/background.png'), 1280, 714, .5, .62).convert('RGBA')
    an = load(E + 'characters/anubis.png'); an = fit(an, h=640); sh, pad = shadow(an, 22, 170)
    paste(bg, sh, 1090 - pad, 714 - an.size[1] - pad + 22, 'lt'); paste(bg, an, 1090, 714 + 8, 'cb')
    an2 = ImageOps.mirror(fit(load(E + 'characters/anubis.png'), h=560)); sh, pad = shadow(an2, 22, 170)
    paste(bg, sh, 190 - an2.size[0] // 2 - pad, 714 - an2.size[1] - pad + 22, 'lt'); paste(bg, an2, 190, 714 + 8, 'cb')
    save(bg, 'kemet.jpg', (1280, 714))
    # lobby tile and banner
    t = cover(load(E + 'background/background.png'), 360, 645, .5, .3).convert('RGBA')
    lg = fit(load(E + 'logo/logo_short.png'), w=320); paste(t, lg, 180, 18, 'ct')
    a = fit(load(E + 'characters/anubis.png'), h=470); sh, pad = shadow(a, 14, 170); paste(t, sh, 180 - a.size[0] // 2 - pad, 645 - a.size[1] - pad + 20, 'lt'); paste(t, a, 180, 650, 'cb')
    save(t, 'tile-kemet.jpg', (360, 645))
    b = cover(load(E + 'background/background.png'), 1000, 278, .5, .55).convert('RGBA')
    a = fit(load(E + 'characters/anubis.png'), h=300); sh, pad = shadow(a, 12, 170); paste(b, sh, 840 - a.size[0] // 2 - pad, 278 - a.size[1] - pad + 14, 'lt'); paste(b, a, 840, 290, 'cb')
    lg = fit(load(E + 'logo/logo_short.png'), h=220); paste(b, lg, 330, 139, 'cc')
    ic = [fit(sym(f), 110, 110) for f in ('high_scarab', 'high_eye')]; paste(b, ic[0], 600, 160, 'cc'); paste(b, ic[1], 690, 110, 'cc')
    save(b, 'banner-kemet.jpg', (1000, 278))

# ================= Rock Climber =================
def climber():
    M = R + 'main_game/'
    ic = lambda n: load(M + f'icon_{n}.png')
    def put(n, name):
        sp = ic(n).resize((288, 288), Image.LANCZOS); b = Image.new('RGBA', sp.size, (24, 16, 10, 255)); b.alpha_composite(sp); save(b, name, (256, 256))
    # lows: boots, rope hook, pickaxe, helmet. highs: tent, crystal, old climber, yeti. wild: logo rock. free: BONUS tile.
    for sid, n in ((0, 4), (1, 5), (8, 2), (9, 1), (2, 6), (4, 3), (5, 8)):
        put(n, {0: 'sym-climber-low0.jpg', 1: 'sym-climber-low1.jpg', 8: 'sym-climber-low8.jpg', 9: 'sym-climber-low9.jpg', 2: 'sym-climber-2.jpg', 4: 'sym-climber-4.jpg', 5: 'sym-climber-5.jpg'}[sid])
    # crystal tile on the same grey/black frame as the kit's icons
    fr = rrect((288, 288), (22, 70, 90, 255), (20, 20, 22, 255), 40, 6); inner = rrect((276, 276), (28, 86, 110, 255), (118, 118, 126, 255), 36, 9)
    base = Image.new('RGBA', (288, 288), (0, 0, 0, 0)); base.alpha_composite(fr); base.alpha_composite(inner, (6, 6))
    g = load(R + 'bonus_game/gem_blue.png'); g = fit(g, 250, 250)
    glow = Image.new('RGBA', (288, 288), (0, 0, 0, 0)); gg = fit(load(R + 'bonus_game/gem_blue.png'), 260, 260); sh, pad = shadow(gg, 20, 255)
    paste(base, sh, 144 - gg.size[0] // 2 - pad, 144 - gg.size[1] // 2 - pad, 'lt'); paste(base, g, 144, 146, 'cc')
    b = Image.new('RGBA', base.size, (24, 16, 10, 255)); b.alpha_composite(base); save(b, 'sym-climber-3.jpg', (256, 256))
    # wild: the rock logo tile with a WILD ribbon
    w = ic(7).resize((288, 288), Image.LANCZOS); label(w, 'WILD', fill=(255, 235, 90), y=.74, size=.2)
    b = Image.new('RGBA', w.size, (24, 16, 10, 255)); b.alpha_composite(w); save(b, 'sym-climber-6.jpg', (256, 256))
    bo = load(R + 'animations/bonus/bonus_00.png').resize((288, 288), Image.LANCZOS); label(bo, 'FREE', y=.72, size=.17)
    b = Image.new('RGBA', bo.size, (24, 16, 10, 255)); b.alpha_composite(bo); save(b, 'sym-climber-7.jpg', (256, 256))
    # scene
    bg = load(M + 'screen.png'); bg.alpha_composite(load(M + 'back.png')); bg = cover(bg, 1280, 714, .5, .55)
    pers = load(M + 'pers_static.png')
    p = pers.resize((int(pers.size[0] * 1.15), int(pers.size[1] * 1.15)), Image.LANCZOS); sh, pad = shadow(p, 16, 150)
    paste(bg, sh, 1125 - p.size[0] // 2 - pad, 714 - p.size[1] - pad - 6 + 16, 'lt'); paste(bg, p, 1125, 714 - 6, 'cb')
    p2 = ImageOps.mirror(pers.resize((int(pers.size[0] * 1.05), int(pers.size[1] * 1.05)), Image.LANCZOS)); sh, pad = shadow(p2, 16, 150)
    paste(bg, sh, 155 - p2.size[0] // 2 - pad, 714 - p2.size[1] - pad - 6 + 16, 'lt'); paste(bg, p2, 155, 714 - 6, 'cb')
    save(bg, 'climber.jpg', (1280, 714))
    t = cover(load(M + 'back.png'), 360, 645, .5, .5).convert('RGBA'); s2 = load(M + 'screen.png'); s2 = cover(s2, 360, 645).convert('RGBA'); s2.alpha_composite(t); t = s2
    lg = fit(ic(7), 120, 120); paste(t, lg, 180, 36, 'ct')
    pp = pers.resize((int(pers.size[0] * 1.0), int(pers.size[1] * 1.0)), Image.LANCZOS); sh, pad = shadow(pp, 14, 150); paste(t, sh, 180 - pp.size[0] // 2 - pad, 645 - pp.size[1] - pad + 14, 'lt'); paste(t, pp, 180, 645, 'cb')
    ys = fit(ic(8), 110, 110); paste(t, ys, 62, 400, 'cc'); paste(t, fit(ic(6), 110, 110), 298, 330, 'cc')
    save(t, 'tile-climber.jpg', (360, 645))
    b = load(M + 'screen.png'); b.alpha_composite(load(M + 'back.png')); b = cover(b, 1000, 278, .5, .5).convert('RGBA')
    pp = pers.resize((int(pers.size[0] * .56), int(pers.size[1] * .56)), Image.LANCZOS); paste(b, pp, 860, 280, 'cb')
    x = 70
    for n in (1, 6, 3, 8): paste(b, fit(ic(n), 120, 120), x + 60, 150, 'cc'); x += 130
    lg = fit(ic(7), 150, 150); paste(b, lg, 700, 140, 'cc')
    save(b, 'banner-climber.jpg', (1000, 278))
kemet(); climber(); print('unity slot art built')
