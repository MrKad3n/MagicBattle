"""
Paints Seraphel's rig parts as raster art and packs them into one atlas, like the player's body.png / weapons.png.

    python tools/seraphel-parts.py

Writes one atlas per version — images/enemies/seraphel-rig.png (base) and seraphel-rig-alpha / -elder / -tyrant.png
for his ★ / ★★ / ★★★ versions — and prints the slicing table of each (META) that js/enemies/seraphel-kit.js inlines.
The versions share the part names; each repaints the armour, wings, halo, helm and blade:
  ★   Dawn Ascendant   brighter gold-trimmed plate, violet cloth, a halo of rays, a crested helm, a gold-edged blade
  ★★  Sunforged Judge  gold plate over crimson, gilded wings, a double halo of rays, a crowned helm, a broad runed blade
  ★★★ Wrath of Dawn    obsidian plate split by molten gold, dark wings burning at the tips, a crown of blades for a
                       halo, a horned helm with a red-gold visor, a great blade of white fire
Every part is painted at SS x its final size (shaded fills, rim light, outline, glow) and downsampled, so it reads as
painted pixels rather than vector shapes. Units: the rig's skeleton units; parts are stored at PX pixels per unit.
Limbs point straight down from their anchor (the joint they hang from), as the rig rotates them.
"""
import json, math, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

PX, SS = 2, 4                 # stored pixels per unit · supersampling while painting
K = PX * SS                   # painting pixels per unit
ROOT = os.path.join(os.path.dirname(__file__), '..')
OUTS = ['seraphel-rig.png', 'seraphel-rig-alpha.png', 'seraphel-rig-elder.png', 'seraphel-rig-tyrant.png']

# each version's colours (base, ★, ★★, ★★★); set_tier() makes them the module's colours while that version is painted
PALETTES = {
    0: dict(IVORY=(246, 240, 226), IVORY_D=(196, 182, 150), IVORY_DD=(120, 104, 78), GOLD=(214, 168, 64), GOLD_D=(138, 100, 32), GOLD_L=(255, 226, 140),
            NAVY=(44, 58, 110), NAVY_D=(22, 28, 58), LINE=(58, 44, 26), LIGHT=(255, 236, 180), LIGHT_W=(255, 255, 248), EMBER=(255, 138, 64),
            W_WHITE=(255, 253, 247), W_IVORY=(240, 232, 214), W_TIP=(255, 214, 140), W_TERT=(250, 238, 210), W_LINE=(150, 122, 74), W_SPINE=(226, 206, 160),
            W_GLOW=(255, 232, 180), W_GLOWK=0.75, VISOR=(255, 220, 140)),
    1: dict(IVORY=(252, 249, 240), IVORY_D=(214, 198, 160), IVORY_DD=(150, 120, 70), GOLD=(236, 186, 62), GOLD_D=(150, 104, 26), GOLD_L=(255, 238, 156),
            NAVY=(78, 62, 156), NAVY_D=(36, 26, 84), LINE=(62, 44, 22), LIGHT=(255, 240, 190), LIGHT_W=(255, 255, 250), EMBER=(255, 150, 70),
            W_WHITE=(255, 255, 252), W_IVORY=(246, 238, 216), W_TIP=(255, 206, 110), W_TERT=(255, 236, 196), W_LINE=(170, 130, 64), W_SPINE=(236, 206, 140),
            W_GLOW=(255, 226, 150), W_GLOWK=1.0, VISOR=(255, 226, 150)),
    2: dict(IVORY=(246, 214, 128), IVORY_D=(196, 140, 52), IVORY_DD=(120, 76, 22), GOLD=(255, 246, 222), GOLD_D=(196, 160, 100), GOLD_L=(255, 255, 244),
            NAVY=(150, 28, 40), NAVY_D=(66, 10, 18), LINE=(70, 40, 14), LIGHT=(255, 244, 210), LIGHT_W=(255, 255, 255), EMBER=(255, 160, 80),
            W_WHITE=(255, 244, 206), W_IVORY=(242, 204, 122), W_TIP=(255, 255, 238), W_TERT=(255, 226, 160), W_LINE=(160, 110, 40), W_SPINE=(255, 236, 170),
            W_GLOW=(255, 214, 120), W_GLOWK=1.15, VISOR=(255, 250, 220)),
    3: dict(IVORY=(78, 68, 76), IVORY_D=(30, 24, 30), IVORY_DD=(255, 170, 70), GOLD=(244, 182, 58), GOLD_D=(130, 70, 16), GOLD_L=(255, 222, 120),
            NAVY=(124, 14, 30), NAVY_D=(46, 4, 12), LINE=(16, 8, 8), LIGHT=(255, 206, 120), LIGHT_W=(255, 250, 226), EMBER=(255, 120, 50),
            W_WHITE=(96, 84, 94), W_IVORY=(52, 44, 52), W_TIP=(255, 186, 72), W_TERT=(150, 90, 60), W_LINE=(22, 14, 14), W_SPINE=(255, 170, 70),
            W_GLOW=(255, 150, 50), W_GLOWK=1.35, VISOR=(255, 90, 50)),
}
TIER = 0
def set_tier(t):
    global TIER
    TIER = t
    globals().update(PALETTES[t])
set_tier(0)

def canvas(w, h): return Image.new('RGBA', (int(w * K), int(h * K)), (0, 0, 0, 0))
def mask_of(size, draw_fn):
    m = Image.new('L', size, 0); draw_fn(ImageDraw.Draw(m)); return m
def grad(size, c0, c1, horizontal=False):
    w, h = size; g = Image.new('RGBA', size)
    px = g.load(); n = w if horizontal else h
    for i in range(n):
        t = i / max(1, n - 1); c = tuple(int(c0[k] + (c1[k] - c0[k]) * t) for k in range(3)) + (255,)
        if horizontal:
            for y in range(h): px[i, y] = c
        else:
            for x in range(w): px[x, i] = c
    return g
def fill(img, m, c0, c1=None, horizontal=False):
    src = grad(img.size, c0, c1 or c0, horizontal)
    img.alpha_composite(Image.composite(src, Image.new('RGBA', img.size, (0, 0, 0, 0)), m))
def shade(img, m, side='left', strength=0.35):
    """darken the far side of a shape and lift the near side: a light from the upper front"""
    w, h = img.size
    g = Image.new('L', (w, h)); px = g.load()
    for x in range(w):
        t = x / max(1, w - 1); v = int(255 * strength * (t if side == 'left' else 1 - t))
        for y in range(h): px[x, y] = v
    dark = Image.new('RGBA', (w, h), (30, 20, 10, 255))
    a = ImageChops.multiply(g, m)
    img.alpha_composite(Image.composite(dark, Image.new('RGBA', (w, h), (0, 0, 0, 0)), a).point(lambda v: v) if False else Image.merge('RGBA', (*dark.split()[:3], a)))
def outline(img, width=1.2, color=LINE):
    a = img.split()[3]
    grow = a.filter(ImageFilter.MaxFilter(int(width * SS) * 2 + 1))
    under = Image.new('RGBA', img.size, color + (0,)); under.putalpha(grow)
    under.alpha_composite(img); return under
def glow(img, radius, color, strength=1.0):
    a = img.split()[3].filter(ImageFilter.GaussianBlur(radius * SS))
    a = a.point(lambda v: min(255, int(v * strength)))
    g = Image.new('RGBA', img.size, color + (0,)); g.putalpha(a)
    g.alpha_composite(img); return g
def pad(img, p):
    out = Image.new('RGBA', (img.width + 2 * p, img.height + 2 * p), (0, 0, 0, 0)); out.alpha_composite(img, (p, p)); return out
def U(v): return v * K
def poly(d, pts, fillv=255): d.polygon([(U(x), U(y)) for x, y in pts], fill=fillv)
def line(img, pts, color, width):
    d = ImageDraw.Draw(img); d.line([(U(x), U(y)) for x, y in pts], fill=color + (255,), width=int(width * K), joint='curve')

PARTS = {}
def part(name, img, ax, ay, padding=6):
    """store a painted part: (ax, ay) is its anchor in units on the painting"""
    img = pad(img, padding * SS)
    small = img.resize((img.width // SS, img.height // SS), Image.LANCZOS)
    PARTS[name] = (small, (ax * K + padding * SS) / SS, (ay * K + padding * SS) / SS)

# ---------------- helm: a great helm with a T-visor of light and a crest, a plume flowing back ----------------
def helm():
    w, h = 22, 26; img = canvas(w, h); cx = 12
    # plume first (behind): flows back (to -x)
    # a plume of a few flowing strands, sweeping back from the crest
    for k, (dy, L) in enumerate(((0, 11), (1.6, 10), (3.2, 8.5))):
        st = canvas(w, h); pts = [(cx - 1, 4.5 + dy * 0.4)]
        for i in range(1, 9):
            t = i / 8; pts.append((cx - 1 - L * t, 4.5 + dy + 6 * t * t + math.sin(t * 3 + k) * 0.8))
        line(st, pts, GOLD_L if k == 0 else GOLD, 1.6 - k * 0.3)
        img.alpha_composite(st)
    m = mask_of(img.size, lambda d: d.rounded_rectangle((U(cx - 7.5), U(4), U(cx + 7.5), U(22)), radius=U(6.5), fill=255))
    fill(img, m, IVORY, IVORY_D)
    shade(img, m, 'left', 0.35)
    # gold rim and crest ridge
    line(img, [(cx - 7.2, 15.5), (cx + 7.2, 15.5)], GOLD_D, 1.0)
    line(img, [(cx, 4.2), (cx, 15)], GOLD, 1.2)
    # the visor: a T of light
    v = canvas(w, h); line(v, [(cx + 1.5, 12), (cx + 7, 12)], LIGHT_W, 1.4); line(v, [(cx + 3.5, 12), (cx + 3.5, 18)], LIGHT, 1.1)
    v = glow(v, 1.6, VISOR, 1.6 + 0.5 * TIER)
    img.alpha_composite(v)
    # specular on the dome
    line(img, [(cx - 3, 6.5), (cx + 2, 5.6)], (255, 255, 255) if TIER < 3 else (255, 200, 120), 0.7)
    if TIER >= 1:
        # ★ a sun crest · ★★ a crown of rays · ★★★ a crown of blades and two horns sweeping back
        cr = canvas(w, h)
        n = (0, 3, 5, 5)[TIER]; tall = (0, 3.2, 4.4, 5.6)[TIER]
        for i in range(n):
            t = i / max(1, n - 1); x0 = cx - 4.6 + 9.2 * t; hh = tall * (1 - 0.45 * abs(t - 0.5) * 2)
            m = mask_of(cr.size, lambda d, x0=x0, hh=hh: poly(d, [(x0 - 1.1, 5.8), (x0, 5.6 - hh), (x0 + 1.1, 5.8)]))
            fill(cr, m, GOLD_L, GOLD)
        if TIER >= 3:
            for k in (0, 1):
                o = k * 1.5
                pts = [(cx - 3 + o, 7.5), (cx - 8 + o, 3), (cx - 13 + o, 1.2), (cx - 9.5 + o, 4.6), (cx - 5 + o, 10)]
                m = mask_of(cr.size, lambda d, pts=pts: poly(d, pts)); fill(cr, m, (70, 58, 64), (24, 18, 22))
                line(cr, [pts[0], pts[1], pts[2]], GOLD, 0.45)
        img.alpha_composite(glow(outline(cr, 0.5), 1.2, GOLD_L if TIER < 3 else (255, 150, 60), 0.9))
    if TIER >= 3:
        # molten seams across the obsidian
        sm = canvas(w, h); line(sm, [(cx - 6, 9), (cx - 3, 11.5), (cx - 4, 14)], (255, 190, 90), 0.45); line(sm, [(cx + 5.5, 17), (cx + 2, 19.5)], (255, 190, 90), 0.4)
        img.alpha_composite(glow(sm, 0.8, (255, 120, 40), 1.6))
    part('helm', outline(img, 1.0), cx, 22)

# ---------------- halo (whole, cracked) ----------------
def halo(cracked):
    if TIER == 0:
        w, h = 30, 10; img = canvas(w, h)
        d = ImageDraw.Draw(img)
        box = (U(2), U(2), U(28), U(8))
        if cracked:
            d.arc(box, 30, 330, fill=GOLD_L + (255,), width=int(1.6 * K))
        else:
            d.ellipse(box, outline=GOLD_L + (255,), width=int(1.6 * K))
        img = glow(img, 2.2, (255, 214, 120), 2.0)
        part('halo_cracked' if cracked else 'halo', img, 15, 5)
        return
    # the halo seen a little from below, with rays (★), a second ring (★★) or a crown of blades standing on it (★★★)
    w, h = 44, 22; img = canvas(w, h); cx, cy = 22, 12; rx, ry = 13, 3.2
    ring = canvas(w, h); dr = ImageDraw.Draw(ring)
    if cracked: dr.arc((U(cx - rx), U(cy - ry), U(cx + rx), U(cy + ry)), 75, 400, fill=GOLD_L + (255,), width=int(1.6 * K))
    else: dr.ellipse((U(cx - rx), U(cy - ry), U(cx + rx), U(cy + ry)), outline=GOLD_L + (255,), width=int(1.6 * K))
    if TIER >= 2: dr.ellipse((U(cx - rx - 3.5), U(cy - ry - 1.4), U(cx + rx + 3.5), U(cy + ry + 1.4)), outline=LIGHT + (200,), width=int(0.7 * K))
    img.alpha_composite(ring)
    n = (0, 12, 16, 14)[TIER]
    for i in range(n):
        a = i / n * 360
        if cracked and 40 < a < 70: continue
        q = math.radians(a); ex, ey = math.cos(q), math.sin(q)
        bx, by = cx + ex * rx, cy + ey * ry
        if TIER < 3:
            L = (3.2 if i % 2 == 0 else 1.8) * (1.3 if TIER == 2 else 1)
            line(img, [(bx + ex * 0.8, by), (bx + ex * (0.8 + L * 0.6), by - L * (0.8 if ey <= 0.2 else 0.25))], LIGHT_W, 0.5)
        else:
            # a blade standing on the ring, pointing out and up
            L = 6.5 if i % 2 == 0 else 4.2; up = 0.85 if ey <= 0.2 else 0.35
            tx, ty = bx + ex * L * 0.5, by - L * up
            nx, ny = -(ty - by), (tx - bx); nn = math.hypot(nx, ny) or 1; nx, ny = nx / nn * 0.75, ny / nn * 0.75
            m = mask_of(img.size, lambda d, pts=[(bx - nx, by - ny), (tx, ty), (bx + nx, by + ny)]: poly(d, pts)); fill(img, m, LIGHT_W, GOLD)
    img = glow(img, 2.2, (255, 214, 120) if TIER < 3 else (255, 140, 50), 2.0 + 0.3 * TIER)
    part('halo_cracked' if cracked else 'halo', img, cx, cy)

# ---------------- torso: a breastplate over navy cloth, a gem of light at the heart ----------------
def torso():
    w, h = 26, 30; img = canvas(w, h); cx = 13
    cloth = mask_of(img.size, lambda d: poly(d, [(cx - 9, 2), (cx + 9, 2), (cx + 8, 29), (cx - 8, 29)]))
    fill(img, cloth, NAVY, NAVY_D)
    m = mask_of(img.size, lambda d: poly(d, [(cx - 11, 2), (cx + 11, 2), (cx + 9.5, 12), (cx + 6, 24), (cx - 6, 24), (cx - 9.5, 12)]))
    fill(img, m, IVORY, IVORY_D)
    shade(img, m, 'left', 0.4)
    # ribs of the cuirass and gold trim
    for yy in (8, 13, 18): line(img, [(cx - 7 + yy * 0.1, yy), (cx + 7 - yy * 0.1, yy)], IVORY_DD, 0.5)
    line(img, [(cx - 11, 2.2), (cx + 11, 2.2)], GOLD, 1.2)
    line(img, [(cx - 6, 24), (cx + 6, 24)], GOLD, 1.0)
    # belt
    b = mask_of(img.size, lambda d: d.rectangle((U(cx - 8), U(25), U(cx + 8), U(28.5)), fill=255)); fill(img, b, GOLD, GOLD_D)
    # the gem of light
    gem = canvas(w, h); dg = ImageDraw.Draw(gem); dg.ellipse((U(cx - 2), U(8.5), U(cx + 2), U(12.5)), fill=LIGHT_W + (255,))
    img.alpha_composite(glow(gem, 2.5 + 0.5 * TIER, (255, 214, 120) if TIER < 3 else (255, 120, 40), 2.2 + 0.4 * TIER))
    if TIER >= 2:
        # rays engraved from the heart across the cuirass
        r = canvas(w, h)
        for i in range(7):
            a = math.radians(-160 + i * 23.3); line(r, [(cx + math.cos(a) * 3, 10.5 + math.sin(a) * 3), (cx + math.cos(a) * (7 + (i % 2) * 2), 10.5 + math.sin(a) * (6 + (i % 2) * 2))], GOLD_D if TIER == 2 else (255, 190, 90), 0.5)
        img.alpha_composite(glow(r, 0.8, (255, 160, 60), 1.2) if TIER == 3 else r)
    if TIER >= 3:
        sm = canvas(w, h); line(sm, [(cx - 9, 5), (cx - 6, 9), (cx - 7, 14), (cx - 4, 20)], (255, 196, 96), 0.5); line(sm, [(cx + 8, 7), (cx + 5, 12), (cx + 6, 18)], (255, 196, 96), 0.5)
        img.alpha_composite(glow(sm, 1.0, (255, 110, 40), 1.8))
    part('torso', outline(img, 1.0), cx, 28.5)

def tabard():
    w, h = 20, 32; img = canvas(w, h); cx = 10
    m = mask_of(img.size, lambda d: poly(d, [(cx - 7, 0), (cx + 7, 0), (cx + 8.5, 29), (cx, 31.5), (cx - 8.5, 29)]))
    # white for the base and ★; the cloth's colour (crimson) for ★★ and ★★★
    fill(img, m, *(((250, 246, 236), (214, 204, 184)) if TIER < 2 else (NAVY, NAVY_D)))
    shade(img, m, 'left', 0.3)
    line(img, [(cx - 6.4, 1), (cx - 7.8, 28.5), (cx, 31), (cx + 7.8, 28.5), (cx + 6.4, 1)], GOLD, 0.9 + 0.2 * TIER)
    # a sun sigil
    s = canvas(w, h); ds = ImageDraw.Draw(s); ds.ellipse((U(cx - 2.6), U(9), U(cx + 2.6), U(14.2)), outline=(GOLD_D if TIER < 2 else GOLD) + (255,), width=int(0.7 * K))
    for i in range(8):
        a = i / 8 * math.tau; line(s, [(cx + math.cos(a) * 3.4, 11.6 + math.sin(a) * 3.4), (cx + math.cos(a) * 4.8, 11.6 + math.sin(a) * 4.8)], GOLD_D if TIER < 2 else GOLD, 0.5)
    img.alpha_composite(s)
    part('tabard', outline(img, 0.9), cx, 0)

def pauldron():
    w, h = 17, 14; img = canvas(w, h)
    m = mask_of(img.size, lambda d: d.ellipse((U(1), U(1), U(16), U(13)), fill=255))
    fill(img, m, IVORY, IVORY_D); shade(img, m, 'left', 0.4)
    d = ImageDraw.Draw(img); d.arc((U(1.5), U(1.5), U(15.5), U(12.5)), 190, 350, fill=GOLD + (255,), width=int(1 * K))
    line(img, [(4, 4), (9, 2.8)], (255, 255, 255) if TIER < 3 else (255, 190, 90), 0.6)
    if TIER >= 2:
        # feathered spikes of gold along its top
        for x0, L in ((5, 4.5), (8.5, 5.5), (12, 4.2)):
            m = mask_of(img.size, lambda d, x0=x0, L=L: poly(d, [(x0 - 1.4, 3.5), (x0 - 2.2, 3.5 - L), (x0 + 1.2, 3.2)])); fill(img, m, GOLD_L, GOLD)
    part('pauldron', outline(img, 1.0), 8.5, 7)

def limb_plate(name, w, h, top_w, bot_w, joint=True, cloth=False):
    img = canvas(w, h); cx = w / 2
    m = mask_of(img.size, lambda d: d.rounded_rectangle if False else poly(d, [(cx - top_w / 2, 0.5), (cx + top_w / 2, 0.5), (cx + bot_w / 2, h - 0.5), (cx - bot_w / 2, h - 0.5)]))
    if cloth: fill(img, m, NAVY, NAVY_D)
    plate = mask_of(img.size, lambda d: poly(d, [(cx - top_w / 2 + 0.6, 1.5), (cx + top_w / 2 - 0.6, 1.5), (cx + bot_w / 2 - 0.4, h - 2.5), (cx - bot_w / 2 + 0.4, h - 2.5)]))
    fill(img, plate, IVORY, IVORY_D); shade(img, plate, 'left', 0.42)
    line(img, [(cx + top_w * 0.15, 2.5), (cx + bot_w * 0.15, h - 4)], (255, 255, 255), 0.55)
    if joint:
        j = mask_of(img.size, lambda d: d.ellipse((U(cx - 2.6), U(-0.5), U(cx + 2.6), U(4.5)), fill=255)); fill(img, j, GOLD, GOLD_D)
    if TIER >= 1:
        line(img, [(cx - bot_w / 2 + 0.6, h - 3), (cx + bot_w / 2 - 0.6, h - 3)], GOLD, 0.6)
    if TIER >= 3:
        sm = canvas(w, h); line(sm, [(cx - top_w * 0.2, 4), (cx + top_w * 0.05, h * 0.45), (cx - bot_w * 0.15, h - 5)], (255, 196, 96), 0.45)
        img.alpha_composite(glow(sm, 0.9, (255, 110, 40), 1.6))
    part(name, outline(img, 0.9), cx, 1.5)

def gauntlet():
    w, h = 10, 10; img = canvas(w, h)
    m = mask_of(img.size, lambda d: d.rounded_rectangle((U(1.5), U(1.5), U(8.5), U(8.5)), radius=U(2.4), fill=255))
    fill(img, m, GOLD_L, GOLD_D); shade(img, m, 'left', 0.35)
    line(img, [(3, 4), (7, 4)], GOLD_D, 0.5); line(img, [(3, 6), (7, 6)], GOLD_D, 0.5)
    part('gauntlet', outline(img, 0.9), 5, 5)

def boot():
    w, h = 10, 11; img = canvas(w, h)
    m = mask_of(img.size, lambda d: poly(d, [(2, 0.5), (8, 0.5), (8.5, 6), (5, 10.5), (2.5, 7)]))
    fill(img, m, IVORY, IVORY_D); shade(img, m, 'left', 0.4)
    line(img, [(2.2, 2), (7.8, 2)], GOLD, 0.8)
    part('boot', outline(img, 0.9), 5, 1)

# ---------------- wings: layered feathers, white to gold; broken ones torn and ember-edged ----------------
def wing(broken):
    """an angel's wing seen from the side: a bony leading edge arching up and back from the shoulder blade to the wrist and
    the tip, long primaries sweeping down and back from the hand, secondaries and tertials hanging along the arm, two rows of
    coverts over their roots and a soft scapular edge. The root (shoulder blade) is at the right; the wing reaches back (left)."""
    w, h = 124, 96; img = canvas(w, h)
    S, E, Wr, T = (116, 40), (94, 20), (66, 9), (38, 8)         # shoulder, elbow, wrist, wingtip
    def along(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    def feather(base, ang, L, W, c0, c1, ember=False, cut=1.0):
        L = L * cut
        dx, dy = math.cos(math.radians(ang)), math.sin(math.radians(ang)); nx, ny = -dy, dx
        P = lambda u, v: (base[0] + dx * L * u + nx * W * v, base[1] + dy * L * u + ny * W * v)
        pts = [P(0, 0.32), P(0.3, 0.52), P(0.65, 0.5), P(0.88, 0.36), P(1, 0.05), P(0.97, -0.18), P(0.85, -0.38), P(0.55, -0.48), P(0.25, -0.46), P(0, -0.3)]
        f = canvas(w, h); m = mask_of(f.size, lambda d: poly(d, pts))
        # colour runs from the root to the tip, the lower vane a touch darker
        src = Image.new('RGBA', f.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(src)
        for k in range(12):
            u0 = k / 12; col = tuple(int(c0[q] + (c1[q] - c0[q]) * u0) for q in range(3)) + (255,)
            a0, a1 = P(u0 - 0.02, -1), P(u0 + 0.1, -1); b0, b1 = P(u0 + 0.1, 1), P(u0 - 0.02, 1)
            dd.polygon([(U(a0[0]), U(a0[1])), (U(a1[0]), U(a1[1])), (U(b0[0]), U(b0[1])), (U(b1[0]), U(b1[1]))], fill=col)
        f.alpha_composite(Image.composite(src, Image.new('RGBA', f.size, (0, 0, 0, 0)), m))
        lower = mask_of(f.size, lambda d: poly(d, [P(0.05, 0), P(1, 0.02), P(0.85, -0.38), P(0.55, -0.48), P(0.25, -0.46), P(0, -0.3)]))
        shadow = Image.new('RGBA', f.size, (80, 60, 30, 46)); f.alpha_composite(Image.composite(shadow, Image.new('RGBA', f.size, (0, 0, 0, 0)), ImageChops.multiply(lower, m)))
        line(f, [P(0.02, 0), P(0.95, 0.04)], W_SPINE, 0.32)
        if ember: line(f, [P(0.9, 0.3), P(1.0, 0.04), P(0.92, -0.3)], (230, 90, 30), 0.6)
        img.alpha_composite(outline(f, 0.35, W_LINE))
    white, ivory, gold = W_WHITE, W_IVORY, W_TIP
    tipc = EMBER if broken else gold
    gone = lambda row, i: broken and ((row == 'p' and i in (2, 5, 8)) or (row == 's' and i in (3, 6)))
    cutf = lambda row, i: 0.6 if broken and ((row == 'p' and i in (1, 6)) or (row == 's' and i == 1)) else 1.0
    # primaries: from the hand, fanning from down-and-back at the wrist to straight back at the tip
    n = 10
    for i in range(n):
        if gone('p', i): continue
        t = i / (n - 1); base = along(Wr, T, t * 0.9)
        feather(base, 112 + t * 62, 50 - t * 16, 9.5 - t * 2.5, ivory, tipc, broken, cutf('p', i))
    # secondaries along the forearm, hanging down and a little back
    n = 9
    for i in range(n):
        if gone('s', i): continue
        t = i / (n - 1); base = along(E, Wr, t)
        feather(base, 96 + t * 14, 40 + t * 4, 10, white, tipc, broken, cutf('s', i))
    # tertials near the body, shorter
    for i in range(5):
        t = i / 4; base = along(S, E, 0.15 + t * 0.85)
        feather(base, 92 + t * 3, 30 - t * 4, 10, white, W_TERT if not broken else (255, 190, 140))
    # two rows of coverts over the roots
    for row, (L, W, off) in enumerate(((17, 9, 4.5), (10, 8, 1.5))):
        n = 13 if row == 0 else 11
        for i in range(n):
            t = i / (n - 1)
            base = along(S, E, t * 2) if t < 0.5 else along(E, T, (t - 0.5) * 2)
            base = (base[0], base[1] + off)
            feather(base, 100 + t * 50, L * (1 - 0.35 * t), W * (1 - 0.3 * t), white, ivory)
    # the leading edge: the arm under its small feathers, gold along the top
    edge = canvas(w, h)
    line(edge, [S, E, Wr, T], (250, 244, 228) if TIER < 3 else (70, 60, 66), 4.2)
    line(edge, [(S[0], S[1] - 1.6), (E[0], E[1] - 1.8), (Wr[0], Wr[1] - 1.6), (T[0] + 2, T[1] - 0.8)], GOLD, 1.0 + 0.25 * TIER)
    img.alpha_composite(outline(edge, 0.5, W_LINE))
    img = glow(img, 2.2 + 0.4 * TIER, (255, 150, 70) if broken else W_GLOW, W_GLOWK)
    part('wing_broken' if broken else 'wing', img, S[0], S[1])

# ---------------- the sword of light (whole, fractured) ----------------
def sword(broken):
    w, h = 12 + 2 * TIER, 78; img = canvas(w, h); cx = w / 2
    bw = (2.6, 2.8, 3.5, 4.2)[TIER]      # half the blade's width at the guard
    blade = canvas(w, h)
    segs = [(14, 36), (39, 57), (60, 76)] if broken else [(14, 76)]
    hw = lambda y: max(0.2, bw * (1 - (y - 14) / 64))
    for (y0, y1) in segs:
        m = mask_of(blade.size, lambda d, y0=y0, y1=y1: poly(d, [(cx - bw * (1 - (y0 - 14) / 70), y0), (cx + bw * (1 - (y0 - 14) / 70), y0), (cx + hw(y1), y1 - (1.5 if y1 >= 76 else 0)), (cx, y1), (cx - hw(y1), y1 - (1.5 if y1 >= 76 else 0))]))
        fill(blade, m, LIGHT_W, (255, 200, 140) if broken else LIGHT)
        line(blade, [(cx, y0 + 1), (cx, y1 - 2)], (255, 255, 255), 0.6 + 0.2 * TIER)
        if TIER >= 1:
            # ★ gold edges · ★★ runes down the fuller · ★★★ flames licking off the edges
            for sx in (-1, 1): line(blade, [(cx + sx * hw(y0) * 0.85, y0 + 0.5), (cx + sx * hw(y1) * 0.85, y1 - 2)], GOLD_L if TIER < 3 else (255, 140, 60), 0.4)
        if TIER >= 2:
            for yy in range(y0 + 4, y1 - 4, 6): line(blade, [(cx - 0.8, yy), (cx + 0.8, yy + 1.4)], GOLD_D if TIER == 2 else (255, 90, 40), 0.35)
        if TIER >= 3:
            for yy in range(y0 + 3, y1 - 3, 5):
                for sx in (-1, 1):
                    wy = hw(yy); line(blade, [(cx + sx * wy, yy), (cx + sx * (wy + 1.6), yy - 2.2), (cx + sx * (wy + 0.6), yy - 3.4)], (255, 180, 80), 0.4)
    blade = glow(blade, 3.0 + 0.6 * TIER, (255, 170, 90) if broken else ((255, 214, 130) if TIER < 3 else (255, 140, 50)), 2.2 + 0.3 * TIER)
    img.alpha_composite(blade)
    # hilt: pommel, grip, crossguard
    m = mask_of(img.size, lambda d: d.ellipse((U(cx - 2), U(0.5), U(cx + 2), U(4.5)), fill=255)); fill(img, m, GOLD_L, GOLD_D)
    m = mask_of(img.size, lambda d: d.rectangle((U(cx - 1.2), U(4), U(cx + 1.2), U(11)), fill=255)); fill(img, m, (120, 80, 40), (70, 44, 20))
    gw = 5.5 + 0.8 * TIER      # the crossguard widens and its ends sweep up on the higher versions
    m = mask_of(img.size, lambda d: poly(d, [(cx - gw, 11 - 0.7 * TIER), (cx - gw + 1.2, 11), (cx + gw - 1.2, 11), (cx + gw, 11 - 0.7 * TIER), (cx + gw - 1, 13.8), (cx, 14.6 + 0.3 * TIER), (cx - gw + 1, 13.8)])); fill(img, m, GOLD_L, GOLD_D)
    part('sword_broken' if broken else 'sword', outline(img, 0.7) if False else img, cx, 7.5)

def paint_all():
    helm(); halo(False); halo(True); torso(); tabard(); pauldron()
    limb_plate('upperArm', 10, 16, 8, 7); limb_plate('forearm', 9, 15, 7, 6)
    limb_plate('thigh', 12, 20, 10, 8, cloth=True); limb_plate('shin', 10, 19, 8, 7)
    gauntlet(); boot(); wing(False); wing(True); sword(False); sword(True)

# ---------------- pack: one atlas per version ----------------
def pack(out):
    order = sorted(PARTS.items(), key=lambda kv: -kv[1][0].height)
    W = 512; x = y = row = 0; place = {}
    for name, (im, ax, ay) in order:
        if x + im.width > W: x = 0; y += row + 2; row = 0
        place[name] = (x, y); x += im.width + 2; row = max(row, im.height)
    H = y + row
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    meta = {}
    for name, (im, ax, ay) in PARTS.items():
        px0, py0 = place[name]; atlas.alpha_composite(im, (px0, py0))
        meta[name] = { 'sx': px0, 'sy': py0, 'sw': im.width, 'sh': im.height, 'ax': round(ax, 1), 'ay': round(ay, 1) }
    os.makedirs(os.path.dirname(out), exist_ok=True)
    for attempt in range(6):
        try: atlas.save(out, optimize=True); break
        except OSError:
            if attempt == 5: raise
    return meta, atlas.size

metas = []
for tier, name in enumerate(OUTS):
    set_tier(tier); PARTS.clear(); paint_all()
    out = os.path.join(ROOT, 'images', 'enemies', name)
    meta, size = pack(out); metas.append(meta)
    print('wrote', out, size)
print(json.dumps(metas, separators=(',', ':')))
