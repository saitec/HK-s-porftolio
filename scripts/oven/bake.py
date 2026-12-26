"""Bakes every see-through thing on the site except the six cursors: public/toys/*.webp

    uv venv oven && uv pip install --python oven/bin/python bpy==5.3.1 shapely pillow
    oven/bin/python scripts/oven/bake.py            all of it, about an hour
    oven/bin/python scripts/oven/bake.py sun key    only names starting with these; --draft for a quick look

Each thing is ray traced twice, on white paper and on black. What changes between the two is what
you can see through it, so the picture gets a true alpha, coloured shadow and all, and sits right
on a light page, a dark page, or another toy. The sizes are in src/data/toys.json; the page reads it."""
import json, pathlib, sys, tempfile, time
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import shop
from shop import *
from shapely.geometry import LineString
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/toys'; OUT.mkdir(parents=True, exist_ok=True)
D = json.loads((ROOT / 'src/data/toys.json').read_text())
PAGE = np.array([250, 249, 251]) / 255   # the light page (--paper)
DRAFT = '--draft' in sys.argv
only = [a for a in sys.argv[1:] if not a.startswith('-')]
SAMPLES = 14 if DRAFT else 48
SCALE = 1.1 if DRAFT else 2

def render(w, h, build, page, samples, shadow=True):
    shop.PAPER[0] = page
    reset(w, h, samples, SCALE); ground()
    if build: build()
    if not shadow:
        for o in bpy.context.scene.objects:
            if o.type in ('MESH', 'CURVE') and o.name != 'paper': o.visible_shadow = False
    f = tempfile.mktemp('.png'); shoot(f)
    return np.asarray(Image.open(f)).astype(float)[..., :3] / 255
def outline(w, h, build):
    """How much of each pixel the thing covers. For things without a shadow: nothing outside it may show"""
    reset(w, h, 24, SCALE); build(); sc = bpy.context.scene; sc.render.film_transparent = True; sc.cycles.use_denoising = False
    m = bpy.data.materials.new('flat'); m.use_nodes = True; n = m.node_tree; e = n.nodes.new('ShaderNodeEmission'); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs['Surface']); bpy.context.view_layer.material_override = m
    f = tempfile.mktemp('.png'); shoot(f); return np.asarray(Image.open(f)).astype(float)[..., 3] / 255
lin = lambda v: np.where(v <= .04045, v / 12.92, ((np.maximum(v, 0) + .055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)

def bake(name, w, h, build, margin=None, quality=88, shadow=True, fine=1, spun=None, above=None):
    """w, h: the thing itself, in css px; margin: room round it for its shadow; shadow: not for things that turn; spun: round
    things only, from this many px out it's smoothed along the circle, because the light in a round wall comes out in dashes; above: nothing shows higher than this"""
    if only and not any(name.startswith(o) for o in only): return
    t = time.time(); margin = D['margin'] if margin is None else margin
    W, H = w + margin * 2, h + margin * 2
    samples = SAMPLES * fine
    blank = lin(render(W, H, None, (0.955, 0.95, 0.955), 12)).mean(2, keepdims=True)
    gain = lin(PAGE) / blank
    on_white = srgb(lin(render(W, H, build, (0.955, 0.95, 0.955), samples, shadow)) * gain)
    on_black = srgb(lin(render(W, H, build, (0, 0, 0), samples, shadow)) * gain)
    # by the colour that gets through least: exact on white, and on black the plastic glows a little
    a = 1 - ((on_white - on_black) / PAGE).min(2)
    a = np.clip((a - .024) / .976, 0, 1)
    ink = on_white - (1 - a)[..., None] * PAGE            # right on white, and true enough on black
    ink = np.clip(ink, 0, None); a = np.clip(np.maximum(a, ink.max(2)), 0, 1); a[a < .008] = 0
    if not shadow: cover = outline(W, H, build); a = a * cover; ink = ink * cover[..., None]
    if spun:
        pic = np.dstack([ink, a]); turned = []
        for d in np.linspace(-2.4, 2.4, 13):
            turned.append(np.stack([np.asarray(Image.fromarray(pic[..., c].astype('float32')).rotate(d, Image.BICUBIC)) for c in range(4)], -1))
        y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; r = np.hypot(x - a.shape[1] / 2 + .5, y - a.shape[0] / 2 + .5) / SCALE
        m = np.clip((r - spun) / 1.5, 0, 1)[..., None]; pic = pic * (1 - m) + np.clip(np.mean(np.sort(turned, 0)[3:-3], 0), 0, 1) * m; ink, a = pic[..., :3], pic[..., 3]
    if above is not None: k = np.clip((np.arange(len(a)) / SCALE - margin - above) / 1.5, 0, 1)[:, None]; a = a * k; ink = ink * k[..., None]
    # fade the last few pixels, so a shadow never ends in a line
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; edge = np.minimum.reduce([x, y, a.shape[1] - 1 - x, a.shape[0] - 1 - y]) / (margin * SCALE * .7)
    k = np.clip(edge, 0, 1); k = k * k * (3 - 2 * k); a = a * k; ink = ink * k[..., None]
    rgb = np.where(a[..., None] > 0, ink / np.maximum(a, 1e-4)[..., None], 0)
    im = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + .5).astype('uint8'), 'RGBA')
    im.save(OUT / f'{name}.webp', quality=quality, method=6, alpha_quality=95)
    print(f'{name}: {im.size}, {(OUT / f"{name}.webp").stat().st_size // 1024} KB, {time.time() - t:.0f} s', flush=True)

def screen_glass(): return mat('glass', Base_Color=(.003, .006, .004), Roughness=.42, Specular_IOR_Level=.25)

# ---------------------------------------------------------------- the device
def device(L):
    W, H = L['size']; X = lambda x: x - W / 2; Y = lambda y: H / 2 - y; k = L['rim']
    def build():
        loft('shell', rrect(W, H, L['corner']), tray(k, 5, 42), plastic('clear', .5))
        # ribs, moulded into the floor
        p = plastic('clear', .5)
        for x0, y0, x1, y1 in L['ribs']: loft('rib', rrect(abs(x1 - x0) + 5, abs(y1 - y0) + 5, 2.4), [(0, 0), (.4, 9), (1.4, 10)], p, (X((x0 + x1) / 2), Y((y0 + y1) / 2)), 4)
        for x, y in L['screws']: screw(X(x), Y(y), L['screw'], 5, m=steel())
        # speaker: two cones behind a sheet of clear plastic, with a hole in it for every note
        x, y, cell = L['speaker']; cols, rows = 50, 23; w, h = cols * cell, rows * cell; cx, cy = X(x + w / 2), Y(y + h / 2)
        for s, r_ in ((-1, h * .45), (1, h * .45)):
            at = (cx + s * w * .245, cy)
            loft('basket', disc(r_, 160), [(0, 0), (0, 6)] + arc(0, 6, 2, 8, 'v') + [(r_ * .1, 8)] + arc(r_ * .1, 8, r_ * .13, 5, 'h'), steel(), at, 5)
            loft('surround', disc(r_ * .86, 160), [(0, 4)] + arc(0, 4, r_ * .09, 9, 'v') + arc(r_ * .09, 9, r_ * .18, 4, 'h'), black(), at, 5)
            loft('cone', disc(r_ * .69, 160), [(0, 1)] + [(r_ * .42 * q / 48, 9 - 8 * q / 48 + .7 * math.sin(q / 48 * math.pi * 8)) for q in range(49)], solid('orange' if s < 0 else 'purple'), at, 5.6)
            loft('dome', disc(r_ * .3, 96), [(0, 1)] + arc(0, 1, r_ * .28, 9, 'v', 10), steel(), at, 5.6)
        loft('plate', rrect(w + cell * 3, h + cell * 3, cell * 2.2), [(1, 0), (0, 1), (0, 8)] + arc(0, 8, 3, 12, 'v') + arc(3, 12, 6, 9, 'h'), plastic('clear', .5, bump=False), (cx, cy), 17)
        cutout(unary_union([Point(cell * (c + .5) - w / 2, cell * (r_ + .5) - h / 2).buffer(cell * .29, 4) for r_ in range(rows) for c in range(cols)]), .8, black(), (cx, cy), 26.4, .1)
        # screen: glass in a black frame
        x, y, w, h = L['screen']
        frame = Polygon(rrect(w + 16, h + 16, 15)).difference(Polygon(rrect(w - 2, h - 2, 8)))
        cutout(frame, 20, black(), (X(x + w / 2), Y(y + h / 2)), 5, 2)
        loft('glass', rrect(w, h, 8), [(0, 0), (0, 9)], screen_glass(), (X(x + w / 2), Y(y + h / 2)), 5)
        # between the keys: a rib, and a peg at each end of it
        kw, kh = L['key']; ys = sorted({y for _, y in L['keys']})
        for y in ys:
            row = sorted(x for x, y_ in L['keys'] if y_ == y)
            for a, b in zip(row, row[1:]): loft('rib', rrect(3.4, kh * .8, 1.6), [(0, 0), (.4, 9), (1.2, 10)], p, (X((a + kw + b) / 2), Y(y + kh / 2)), 4)
        # posts for the knobs and the wheels they turn
        for x, y in L['knobs'] + L['wheels']: loft('post', disc(7), [(0, 0), (0, 14), (1, 15)], steel(), (X(x), Y(y)), 5)
        # the switch: a slot
        x, y, w, h = L['switch']
        cutout(Polygon(rrect(w + 10, h + 10, 9)).difference(Polygon(rrect(w, h, 5))), 12, white(), (X(x + w / 2), Y(y + h / 2)), 5, 1.4)
        loft('slot', rrect(w, h, 5), [(0, 0), (0, 1)], black(), (X(x + w / 2), Y(y + h / 2)), 5.2)
        for x, y, w, r_ in L.get('motors', []):
            rod(X(x - w / 2), Y(y), X(x + w / 2), Y(y), 5 + r_, r_, steel())
            for s in (-1, 1): rod(X(x + s * w * .5), Y(y), X(x + s * w * .36), Y(y), 5 + r_, r_ * 1.12, white())
        # a clip where the wires come out of something
        for x, y in L.get('clips', []): loft('clip', rrect(24, 9, 3), [(0, 0), (0, 12), (1.6, 14)], white(), (X(x), Y(y)), 5)
        for col, pts in L['wires']:
            P = np.array([[X(a), Y(b)] for a, b in pts], float); n = []
            for i in range(len(P) - 1):     # a smooth line through the points
                p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
                for q in range(14): u = q / 14; n.append(.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
            tube('wire', [(*q, 8.5) for q in n + [P[-1]]], 2.1, solid(col))
    return build

# Every key has its chapter's cursor in it, small: a frame of 72 x 44 round the middle, k: how big.
# This is what stays put; what moves is baked on its own below, and put on top by Mech.astro
def mech(i, k):
    X = lambda x, y=0: (x * k, y * k); cap = lambda x, w=8, h=18: loft('cap', rrect(w * k, h * k, 2.6 * k), [(0, 0), (0, 9 * k)] + arc(0, 9 * k, 2 * k, 11.5 * k, 'v', 4), white(), X(x), 3)
    axle = lambda x, y=0: rod(x * k, y * k, x * k + .01, y * k, 6, 3 * k, steel())
    if i == 0: cutout(Polygon(rrect(20 * k, 22 * k, 4 * k)).difference(Polygon(rrect(13 * k, 15 * k, 2 * k))), 7 * k, white(), X(-24), 3, 1); rod(-16 * k, 0, 4 * k, 0, 6 * k, 1.5 * k, steel())
    if i == 1: cap(-32); cap(32); rod(-30 * k, 0, 30 * k, 0, 8 * k, 2.6 * k, steel())
    if i == 2: rod(-30 * k, 0, 30 * k, 0, 7 * k, 2.4 * k, steel()); rod(0, -19 * k, 0, 19 * k, 7 * k, 2.4 * k, steel())
    if i == 3: loft('plate', disc(13 * k, 72), [(0, 0), (0, 4 * k)] + arc(0, 4 * k, 2 * k, 6 * k, 'v', 4), white(), X(-15), 3); screw(28 * k, 0, 5 * k, 4)
    if i == 4: spiral(0, 0, 4, 2.4 * k, 11 * k, .1, 4, .55 * k, steel())
    if i == 6: axle(-12); axle(11)
def key(i, col, w, h, k):
    def build():
        clear = col in ('clear', 'red')
        loft('cap', rrect(w, h, 16 if k == 1 else 13), tray(.40 if k == 1 else .29, 4, 25), plastic('clear' if clear else col, .4 if clear else .24))
        mech(i, k)
    return build

def knob(col):
    def build():
        k = 72; pts = [((36 - (i % 4 > 1) * 1.6) * math.cos(2 * math.pi * i / (k * 4)), (36 - (i % 4 > 1) * 1.6) * math.sin(2 * math.pi * i / (k * 4))) for i in range(k * 4)]
        m = solid(col) if col != 'steel' else steel(True)
        if col != 'steel':
            m = steel(True); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.95, .16, .015, 1)
        cutout(Polygon(pts), 24, m, (0, 0), 15, 1.6)
    return build
def fan():
    gear(0, 0, 33, 16, white(), 6, 7)
    p = plastic('aqua', .42)
    for i in range(4):
        a = math.pi / 2 * i; blade = [(6, -3), (15, -11), (21.4, -7.6), (22.6, 0), (19.6, 5), (14, 5), (6, 3)]
        q = Polygon(blade).buffer(3).buffer(-1.5); c = np.array(q.exterior.coords)[:-1]; c = c if q.exterior.is_ccw else c[::-1]
        o = loft('blade', c @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]), [(0, 0), (0, 4)] + arc(0, 4, 1.6, 7.5, 'v', 8), p, (0, 0), 23)
        # Pitched like a propeller's, so each one catches the light its own way
        from mathutils import Matrix; o.matrix_world = Matrix.Translation(o.location) @ Matrix.Rotation(math.radians(15), 4, (math.cos(a), math.sin(a), 0))
    screw(0, 0, 8, 29, 45)
def clockwheel():
    gear(0, 0, 33, 16, white(), 6, 7)
    half = lambda s: Polygon([(24 * math.cos(t), 24 * math.sin(t)) for t in np.linspace(s, s + math.pi, 40)])
    cutout(half(0), 8, solid('orange'), (0, 0), 14, 1.2); cutout(half(math.pi), 8, solid('purple'), (0, 0), 14, 1.2); screw(0, 0, 8, 22, 45)
def thumb(): loft('thumb', rrect(24, 32, 7), [(0, 0), (0, 14)] + arc(0, 14, 3, 18, 'v') + arc(3, 18, 6.4, 16, 'h', 4), solid('orange'), (0, 0), 4)

for name in ('wide', 'tall'):
    L = D[name]; bake(f'device-{name}', *L['size'], device(L), D['shade'], 76, fine=3)
    for i, col in enumerate(D['colours']): bake(f'key-{name}-{i + 1}', *L['key'], key(i, col, *L['key'], 1 if name == 'wide' else .6))
# What turns has no shadow in its own picture, or the shadow would go round with it. It has one of its own
def shade(r, cap=0): return lambda: (ghost(loft('shade', disc(r), [(0, 0), (0, 9)], white(), (0, 0), 5)), cap and ghost(loft('shade', disc(cap), [(0, 0), (0, 24)], white(), (0, 0), 14)))
bake('knob-gear', 100, 100, lambda: gear(0, 0, 50, 24, white(), 6, 9), 6, shadow=False); bake('knob-shade', 100, 100, shade(45, 36))
bake('knob-wind', 100, 100, knob('orange'), 6, shadow=False); bake('knob-hour', 100, 100, knob('steel'), 6, shadow=False)
bake('fan', 66, 66, fan, 6, shadow=False); bake('clockwheel', 66, 66, clockwheel, 6, shadow=False); bake('wheel-shade', 66, 66, shade(29)); bake('thumb', 24, 32, thumb)

# ---------------------------------------------------------------- what moves in the keys. Their shadows are the page's, so they always fall the same way
def part(name, w, h, build): bake(name, w, h, build, 6, shadow=False)
def cam():
    q = Point(0, 0).buffer(15, 48).union(box(-21, -11, -6, -4).buffer(3, 12)).difference(Point(-11, 9).buffer(7.4, 32)).buffer(-1.4, 12).buffer(2.4, 12).buffer(-1, 12)
    puff(q, [(0, 0), (.3, 7)] + arc(.3, 7, 4, 13, 'v', 8), white(), (0, 0), 2, .2); screw(0, 0, 5.4, 15, 20)
part('m-cam', 44, 36, cam)
part('m-red', 14, 16, lambda: loft('red', rrect(13, 15, 3), [(0, 0), (0, 12)] + arc(0, 12, 2.6, 15, 'v', 5), solid('red'), (0, 0), 3))
part('m-coil', 30, 14, lambda: coil(-14, 0, 14, 0, 9, 5.4, 8, 1.05, steel()))
part('sleeve', 14, 44, lambda: loft('sleeve', rrect(13, 43, 4.4), [(0, 0), (0, 14)] + arc(0, 14, 4.4, 20, 'v', 8), white(), (0, 0), 3))
part('plate', 6, 20, lambda: loft('plate', rrect(5, 19, 2), [(0, 0), (0, 12)] + arc(0, 12, 1.6, 14, 'v', 5), white(), (0, 0), 3))
part('m-collar', 12, 20, lambda: loft('collar', rrect(11, 19, 3), [(0, 0), (0, 12)] + arc(0, 12, 2.4, 15, 'v', 5), white(), (0, 0), 3))
part('m-hub', 30, 30, lambda: (cutout(Point(0, 0).buffer(13.6, 64), 14, steel(True), (0, 0), 6, 1.6),))
def lever():
    q = unary_union([Point(0, 0).buffer(8.4, 48), Point(15, 0).buffer(4.4, 32), Polygon([(0, 8.4), (15, 4.4), (15, -4.4), (0, -8.4)])]); cutout(q, 7, steel(), (0, 0), 9, 1.8); loft('nut', disc(4.6, 48), [(0, 0), (0, 3)] + arc(0, 3, 1.4, 4.6, 'v', 4), steel(), (0, 0), 15)
part('m-lever', 42, 20, lever)
def balance():
    q = Point(0, 0).buffer(19, 96).difference(Point(0, 0).buffer(15.6, 96))
    for i in range(3): a = math.radians(90 + 120 * i); q = q.union(LineString([(0, 0), (17 * math.cos(a), 17 * math.sin(a))]).buffer(1.5))
    q = q.union(Point(0, 0).buffer(5, 32)); cutout(q, 6, steel(), (0, 0), 9, 1.2)
    for i in range(6): a = math.radians(60 * i + 30); loft('nut', disc(2, 24), [(0, 0), (0, 6), (.6, 6.6)], white(), (17.3 * math.cos(a), 17.3 * math.sin(a)), 9.4)
    screw(0, 0, 3.6, 15, 10)
part('m-balance', 40, 40, balance)
part('m-plus', 40, 40, lambda: puff(box(-17, -4.6, 17, 4.6).union(box(-4.6, -17, 4.6, 17)).buffer(-2.4).buffer(3.6, 12).buffer(-1.2, 12), [(0, 0), (.3, 7)] + arc(.3, 7, 4, 13, 'v', 8), white(), (0, 0), 2, .2))
def play():
    loft('red', rrect(74, 42, 12), [(0, 0), (0, 13)] + arc(0, 13, 5, 19, 'v') + arc(5, 19, 10, 17, 'h', 4), solid('red'), (0, 0), 3)
    cutout(Polygon([(-6, 9), (10, 0), (-6, -9)]).buffer(-1).buffer(2.4, 12), 5, white(), (0, 0), 18, 1.4)
part('m-play', 78, 46, play)
part('ball', 14, 14, lambda: loft('ball', disc(6.4, 48), [(6.2, -6.4)] + arc(6.2, -6.4, 0, 0, 'h', 8)[::1] + arc(0, 0, 6.2, 6.4, 'v', 10), steel(), (0, 0), 7))
# What stays still behind the machines, for the little row of keys and the desks in "Whose problem is it?"
for i in range(5): part(f'm-back-{i}', 80, 44, lambda i=i: mech(i, 1))

# ---------------------------------------------------------------- the sky. What moves is a picture of its own (Sky.astro puts them together)
def even(poly, n):
    """The outline of a shape, as n evenly spaced points, counter-clockwise"""
    c = np.array(poly.exterior.coords)[:-1]; c = c if poly.exterior.is_ccw else c[::-1]
    d = np.cumsum(np.r_[0, np.linalg.norm(np.diff(np.vstack([c, c[:1]]), axis=0), axis=1)]); q = np.linspace(0, d[-1], n, endpoint=False)
    return np.stack([np.interp(q, d, np.r_[c[:, i], c[0, i]]) for i in (0, 1)], 1)
def cloud(lobes, inside, w, soft=30):
    def build():
        s = unary_union([Point(x, y).buffer(r, 64) for x, y, r in lobes]); x0, y0, x1, y1 = s.bounds
        # a flat foot, soft joins
        s = s.union(box(lobes[0][0], 34, lobes[-2][0], 74)).intersection(box(x0, 34, x1, y1)).buffer(16, 32).buffer(-16, 32).buffer(-soft, 48).buffer(soft, 48)
        x0, y0, x1, y1 = s.bounds; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        loft('cloud', even(s, 480) - [mx, my], tray(w, 5, 36), plastic('sky', .5)); at = lambda x, y: (x - mx, y - my); inside(at)
    return build
def rain(at):
    X, Y = at(172, 126); rod(X - 86, Y, X + 86, Y, 13, 3.4, steel())
    for s in (-1, 1): rod(X + s * 88, Y, X + s * 80, Y, 13, 5, white())
    for x, y in ((136, 146), (278, 84)): screw(*at(x, y), 8, 5)
GEARS = ((150, 92, 34, 20, 4), (203, 78, 22, 13, 0))
def vane(at):
    for x, y, r, _, _ in GEARS: loft('post', disc(6), [(0, 0), (0, 10)], steel(), at(x, y), 4)
    for x, y in ((58, 72), (246, 67)): screw(*at(x, y), 7, 5)
    # The rim would show them again, bent into dark spots
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE') and o.name.split('.')[0] in ('post', 'screw', 'cross', 'cup'): o.visible_transmission = o.visible_shadow = False
def small(at):
    X, Y = at(92, 92); screw(X, Y, 6, 5)
C = D['clouds']
bake('cloud-rain', *C['rain'], cloud([(70, 80, 48), (132, 122, 62), (212, 118, 56), (276, 78, 46), (175, 80, 60)], rain, .8))
bake('cloud-vane', *C['vane'], cloud([(66, 74, 42), (128, 98, 58), (200, 86, 48), (256, 70, 36), (160, 70, 44)], vane, .74), fine=2)
bake('cloud-small', *C['small'], cloud([(52, 62, 28), (88, 74, 38), (134, 60, 26), (110, 60, 26)], small, .42, 12))
def drop():
    t = np.linspace(0, 2 * math.pi, 64, endpoint=False); d = np.stack([12.5 * np.sin(t) * np.sin(t / 2) ** 1.4 * 1.15, 17 * np.cos(t)], 1)[::-1]
    loft('drop', d, [(0, 0), (0, 5)] + arc(0, 5, 6, 13, 'v'), plastic('aqua', .5), (0, 0), 6); loft('eye', disc(2.6, 24), [(0, 0), (0, 3)], steel(), (0, 12.5), 16)
bake('drop', 28, 36, drop, 20); bake('coil', 14, 30, lambda: coil(0, 14, 0, -14, 13, 5.4, 7, 1.15, steel()), 16)
bake('gear-white', 72, 72, lambda: (gear(0, 0, 36, 20, white(), 6, 9, 0, 4), screw(0, 0, 9, 15.4)), 6, shadow=False)
bake('gear-orange', 72, 72, lambda: (gear(0, 0, 36, 20, plastic('orange', .2), 6, 9, 0, 4), screw(0, 0, 9, 15.4)), 6, shadow=False)
bake('gear-steel', 48, 48, lambda: (gear(0, 0, 24, 13, steel(), 6, 9), screw(0, 0, 7, 15.4)), 6, shadow=False)
def rays():
    from shapely.affinity import rotate as turn
    ray = Polygon([(40, -22), (90, -8), (95, 0), (90, 8), (40, 22)]).buffer(3, 16)
    q = unary_union([Point(0, 0).buffer(62, 64)] + [turn(ray, 36 * i, origin=(0, 0)) for i in range(10)]).buffer(5, 24).buffer(-13, 24).buffer(8, 24)
    puff(q, tray(.42, 6, 28), plastic('orange', .22))
def hub():
    ghost(loft('shade', disc(80), [(0, 0), (0, 20)], plastic('orange', .2)))
bake('sun-shade', 200, 200, hub); bake('sun-rays', 200, 200, rays, 6, shadow=False)
def ring():
    loft('ring', disc(58, 160), [(0, 0), (0, 8)] + arc(0, 8, 3, 13, 'v') + [(5, 13)] + arc(5, 13, 8, 8, 'h') + [(9, 8)] + arc(9, 8, 10, 12, 'v', 3) + [(12, 12)] + arc(12, 12, 15, 6, 'h'), plastic('yellow', .16), (0, 0), 24)
    loft('floor', disc(43, 96), [(0, 0), (0, 2)], solid('yellow'), (0, 0), 25)
bake('sun-ring', 120, 120, ring, 30)
def moon():
    loft('moon', disc(76, 160), tray(.8, 5, 36), plastic('purple', .5)); p = plastic('purple', .5)
    for x, y, r in ((-28, -20, 11), (-30, 10, 6), (27, 26, 8), (-10, -36, 5)): loft('crater', disc(r, 64), [(0, 0), (0, 5)] + arc(0, 5, 2.4, 8, 'v') + arc(2.4, 8, 5, 1, 'h'), p, (x, y), 4.8)
    for x, y, r in ((12, -10, 19), (-5, 20, 12)): ghost(loft('shade', disc(r), [(0, 0), (0, 8)], white(), (x, y), 7))
bake('moon', 152, 152, moon)

# ---------------------------------------------------------------- cases and buttons: stretched to any size by border-image
def case(col):
    def build():
        loft('case', rrect(240, 240, 44), tray(.72, 4, 36), plastic(col, .34))
        for sx in (-1, 1):
            for sy in (-1, 1): screw(sx * 88, sy * 88, 8, 4, 20 + 40 * sx + 15 * sy)
    return build
def pill(col):
    def build():
        if col == 'red': return loft('cap', rrect(120, 60, 15), [(0, 0), (0, 14)] + arc(0, 14, 5, 20, 'v'), solid('red'), (0, 0))
        loft('pill', rrect(120, 60, 17), tray(.42, 4, 22), plastic(col, .17 if col != 'clear' else .4), (0, 0), 1)
    return build
def well():
    """The frame of a screen, a tube bent round it. The glass is the page's (--glass)"""
    o = np.array(rrect(120, 60, 16)); i = np.array(rrect(106, 46, 10)); ring = Polygon(o).difference(Polygon(i)); puff(ring, [(0, 0), (.3, 5)] + arc(.3, 5, 3.6, 11, 'v', 8), white(), (0, 0), 0, .25)
for c in ('aqua', 'orange', 'purple', 'lime'): bake(f'case-{c}', 240, 240, case(c))
for c in ('clear', 'aqua', 'orange', 'purple', 'pink', 'lime', 'yellow', 'red'): bake(f'pill-{c}', 120, 60, pill(c), 34)
bake('well', 120, 60, well, 34)
bake('bar', 160, 62, lambda: loft('bar', rrect(160, 62, 24), tray(.5, 4, 30), plastic('clear', .5)))
bake('fader', 34, 50, lambda: (loft('fader', rrect(34, 50, 12), [(0, 0), (0, 12)] + arc(0, 12, 4, 17, 'v') + arc(4, 17, 11, 13, 'h'), white()), loft('line', rrect(3.4, 30, 1.6), [(0, 0), (0, 4)], solid('orange'), (0, 0), 12)), 20)

# ---------------------------------------------------------------- the manual's figures
def auto():
    """A Bengaluru auto rickshaw, green below and yellow on top. Its wheels, and the gear in the back, are separate"""
    at = lambda q: Polygon([(x - 180, 122 - y) for x, y in q]); P = lambda x, y: (x - 180, 122 - y)
    body = at([(54, 186), (53, 158), (60, 128), (80, 98), (110, 50), (122, 40), (264, 40), (288, 56), (298, 78), (310, 186)]).buffer(6, 24).buffer(-14, 24).buffer(8, 24)
    door = at([(94, 104), (118, 62), (196, 62), (196, 154), (101, 154)]).buffer(-7).buffer(7, 16); window = at([(214, 62), (268, 62), (279, 78), (284, 116), (214, 116)]).buffer(-7).buffer(7, 16)
    arches = unary_union([Point(*P(78, 188)).buffer(27, 32), Point(*P(256, 188)).buffer(29, 32)])
    low = unary_union([at([(40, 100), (92, 100), (99, 156), (99, 200), (40, 200)]), at([(90, 154), (330, 154), (330, 200), (90, 200)]), at([(204, 128), (330, 128), (330, 200), (204, 200)])])
    cutout(body.difference(arches).buffer(-2), 4, plastic('clear', .5), (0, 0), 1, 1)
    green = body.intersection(low).difference(arches).buffer(-1.5).buffer(1.5, 8); puff(green, tray(.38, 10, 30), plastic('lime', .4), (0, 0), 4, .25)
    top = body.difference(low).difference(unary_union([door, window])).buffer(-.8); puff(max(getattr(top, 'geoms', [top]), key=lambda g: g.area), tray(.38, 10, 30), plastic('yellow', .36), (0, 0), 4, .25)
    top_ = lambda x: 37.5 + 8 * abs((x - 191) / 97) ** 2.4
    xs = np.linspace(94, 288, 60); roof = at([(x, top_(x)) for x in xs] + [(x, 45.5 + 3 * abs((x - 191) / 97) ** 2.4) for x in xs[::-1]]).buffer(4.4, 24); puff(roof, [(0, 0), (0, 3)] + arc(0, 3, 5.4, 12, 'v', 14), plastic('yellow', .85, .13, False), (0, 0), 35, .3)  # it rests on the top of the walls
    tube('post', [(*P(118, 66), 12), (*P(108, 110), 12), (*P(105.4, 158), 12)], 2.6, steel())
    # the seat, the handlebar, the spring under the front, the motor in the back
    seat = at([(148, 154), (148, 134), (186, 134), (186, 92), (196, 92), (196, 154)]).buffer(-3).buffer(3, 12); cutout(seat, 16, white(), (0, 0), 5, 2.4)
    tube('bar', [(*P(103, 128), 18), (*P(112, 116), 20), (*P(130, 112), 20)], 2.2, steel()); rod(*P(122, 113.5), *P(134, 111.4), 20, 3.6, black())
    rod(*P(84, 150), *P(90, 124), 24, 1.8, steel())
    X, Y = P(268, 146); ghost(loft('shade', disc(15), [(0, 0), (0, 8)], white(), (X, Y), 18)); rod(X - 52, Y, X - 34, Y, 30, 8.4, steel()); rod(X - 56, Y, X - 50, Y, 30, 9.4, white()); rod(X - 40, Y, X, Y, 30, 2, steel())
    loft('lamp', disc(12), [(0, 0), (0, 8)] + arc(0, 8, 2.4, 11, 'v', 3), steel(), P(64, 140), 22); loft('bulb', disc(9), [(0, 0), (0, 3)] + arc(0, 3, 8, 9, 'v'), solid('orange'), P(64, 140), 31)
    for x, y in ((236, 144), (294, 170), (122, 168), (212, 168)): screw(*P(x, y), 5.6, 27)
    # Screws sit in the plastic: no shadow of their own on the road
    for o in bpy.context.scene.objects:
        if o.name.startswith(('screw', 'cup')): o.visible_shadow = False
    for x, y, r in ((78, 188, 20), (256, 188, 22)): ghost(loft('shade', disc(r), [(0, 0), (0, 16)], black(), P(x, y), 4))
def front():
    """The same auto from the front, for when it turns round"""
    at = lambda q: Polygon([(x - 62, 122 - y) for x, y in q]); P = lambda x, y: (x - 62, 122 - y)
    lower = at([(8, 186), (6, 132), (16, 112), (108, 112), (118, 132), (116, 186)]).buffer(5, 16).buffer(-10, 16).buffer(5, 16).difference(Point(*P(62, 192)).buffer(23, 32)).buffer(-2).buffer(2, 12)
    upper = at([(14, 116), (24.4, 52), (99.6, 52), (110, 116)]).buffer(4, 16); glass_ = at([(26, 108), (34, 60), (90, 60), (98, 108)]).buffer(-5).buffer(5, 12)
    cutout(upper.union(lower).buffer(-2), 4, plastic('clear', .5), (0, 0), 1, 1)
    puff(lower, tray(.38, 10, 30), plastic('lime', .4), (0, 0), 4, .25); puff(upper.difference(lower.buffer(1)).difference(glass_), tray(.24, 10, 26), plastic('yellow', .36), (0, 0), 4, .25)
    loft('roof', rrect(118, 12.8, 6), [(0, 0), (0, 3)] + arc(0, 3, 5.4, 12, 'v', 14), plastic('yellow', .15, .13, False), P(62, 45.8), 35)
    rod(*P(32, 118), *P(92, 118), 26, 2.4, steel())
    for s in (-1, 1): rod(*P(62 + s * 24, 118), *P(62 + s * 34, 118), 26, 3.8, black()); screw(*P(62 + s * 44, 166), 5.6, 27)
    loft('lamp', disc(15), [(0, 0), (0, 8)] + arc(0, 8, 2.4, 11, 'v', 3), steel(), P(62, 142), 30); loft('bulb', disc(11.5), [(0, 0), (0, 3)] + arc(0, 3, 8, 9, 'v'), solid('orange'), P(62, 142), 40)
    tyre = mat('rubber', Base_Color=(.018, .018, .02), Roughness=.5)
    for x, y, h in ((62, 190, 44), (14, 194, 34), (110, 194, 34)): loft('tyre', rrect(14, h, 6), [(0, 0), (0, 5)] + arc(0, 5, 5, 11, 'v'), tyre, P(x, y), 12 if x == 62 else 0)
    for o in bpy.context.scene.objects:
        if o.name.startswith(('screw', 'cup')): o.visible_shadow = False
def shade(build, turned=False, but=''):
    """Only the shadow of a thing, or of the thing facing the other way: the light stays where it is"""
    from mathutils import Matrix
    build()
    bpy.context.view_layer.update()  # or everything still says it's in the middle
    if but: bpy.data.objects[but].hide_render = True
    for o in list(bpy.context.scene.objects):
        if o.type in ('MESH', 'CURVE') and o.name != 'paper' and not o.hide_render:
            ghost(o)
            if turned: o.matrix_world = Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world
def turning():
    """Halfway round: no wheels and no windows, which would fall in the wrong places"""
    at = lambda q: Polygon([(x - 62, 122 - y) for x, y in q])
    puff(at([(8, 186), (6, 112), (118, 112), (116, 186)]).buffer(-4).buffer(4, 16), tray(.38, 10, 30), plastic('lime', .4), (0, 0), 8, .25)
    puff(at([(14, 111), (24, 52), (100, 52), (110, 111)]).buffer(-4).buffer(4, 16), tray(.24, 10, 26), plastic('yellow', .36), (0, 0), 8, .25)
bake('turn-shade', 124, 186, lambda: shade(turning), above=12)
bake('auto', 290, 186, auto, shadow=False); bake('front', 124, 186, front, shadow=False)
bake('auto-shade', 290, 186, lambda: shade(auto), above=8)
bake('auto-shade-right', 290, 186, lambda: shade(auto, True), above=8); bake('front-shade', 124, 186, lambda: shade(front, but='roof'), above=12)
def wheel():
    loft('tyre', disc(24, 120), [(1, 0), (0, 2), (0, 12)] + arc(0, 12, 4, 17, 'v') + arc(4, 17, 9, 12, 'h'), mat('rubber', Base_Color=(.018, .018, .02), Roughness=.5))
    q = Point(0, 0).buffer(15.4, 48)
    for i in range(5): q = q.difference(Point(9.4 * math.cos(i * 1.2566), 9.4 * math.sin(i * 1.2566)).buffer(2.7, 16))
    cutout(q, 8, white(), (0, 0), 10, 1.2); screw(0, 0, 5.4, 18)
bake('wheel', 48, 48, wheel, 6, shadow=False)
bake('road', 330, 8, lambda: (rod(-160, 0, 160, 0, 5, 2.6, steel()), [rod(s * 164, 0, s * 156, 0, 5, 4, white()) for s in (-1, 1)]), 20)
for c in ('clear', 'aqua'): bake(f'puck-{c}', 112, 112, lambda c=c: (loft('puck', disc(56, 160), tray(.5, 5, 30), plastic(c, .36)), cutout(Point(0, 0).buffer(24.4, 64).difference(Point(0, 0).buffer(22.6, 64)), 6, plastic(c, .36), (0, 0), 4, .8)))
def equals():
    for y in (13, -13): loft('bar', rrect(70, 14, 6.6), [(0, 0), (0, 9)] + arc(0, 9, 3, 14, 'v') + [(4.4, 13)] + arc(4.4, 13, 5.4, 9, 'h', 3), plastic('orange', .22), (0, y)); [screw(s * 26, y, 3.6, 10) for s in (-1, 1)]
    for o in bpy.context.scene.objects:
        if o.name.startswith(('screw', 'cup')): o.visible_shadow = False
bake('equals', 72, 42, equals, 30)
bake('slash', 14, 84, lambda: (loft('slash', rrect(12, 82, 5.8), [(0, 0), (0, 7)] + arc(0, 7, 3, 11, 'v'), steel(), (0, 0), 20),), 30)
def dial():
    loft('dial', disc(116, 900), tray(.8, 5, 36), plastic('pink', .34, bump=False))
    # Moulded into the floor, like the arrow's: a ring, and a rib from it to every year
    p = plastic('pink', .3); puff(Point(0, 0).buffer(38, 96).difference(Point(0, 0).buffer(34.6, 96)), [(0, 0), (.3, 5)] + arc(.3, 5, 1.7, 8, 'v'), p, (0, 0), 4, .3)
    for i in range(8):
        a = math.pi * (i + .5) / 4; tube('rib', [(38 * math.sin(a), 38 * math.cos(a), 6), (84 * math.sin(a), 84 * math.cos(a), 6)], 2.2, p)
    for i in range(48):
        a = math.pi * 2 * i / 48; big = i % 6 == 0; r0, r1 = (68, 82) if big else (76, 82)
        rod(r0 * math.sin(a), r0 * math.cos(a), r1 * math.sin(a), r1 * math.cos(a), 7, 1.9 if big else .9, white() if big else steel())
    ghost(loft('shade', disc(20), [(0, 0), (0, 5)], white(), (0, 0), 5))
bake('dial', 232, 232, dial, fine=2, spun=85)
bake('screw', 14, 14, lambda: screw(0, 0, 6, 0, 24), 6)
bake('hand', 20, 96, lambda: (loft('hand', even(Polygon([(-4.6, -20), (4.6, -20), (1.7, 30), (-1.7, 30)]).buffer(2, 12), 240), [(0, 0), (0, 5)] + arc(0, 5, 2, 8, 'v'), white(), (0, 0), 20), loft('hub', disc(9), [(0, 0), (0, 5)] + arc(0, 5, 2, 7, 'v', 3), steel(), (0, -14), 27), screw(0, -14, 5, 34.4)), 24, shadow=False)
def ruler():
    loft('ruler', rrect(380, 58, 20), tray(.46, 4, 26), plastic('purple', .36)); p = white()
    for i in range(37): rod(-162 + i * 9, -9, -162 + i * 9, 1 if i % 6 == 0 else -4, 6, 1.3 if i % 6 == 0 else .7, p if i % 6 == 0 else steel())
    rod(-166, 8, 166, 8, 9, 2.4, steel()); [loft('cap', rrect(9, 18, 3), [(0, 0), (0, 13)] + arc(0, 13, 2.4, 16, 'v', 5), white(), (x * 166, 8), 3) for x in (-1, 1)]
bake('ruler', 380, 58, ruler)
for name, col in (('dot', 'orange'), ('dot-white', 'white')): bake(name, 40, 40, lambda col=col: loft('dot', disc(20, 96), [(0, 0), (0, 8)] + arc(0, 8, 3, 13, 'v') + [(4.6, 13)] + arc(4.6, 13, 7, 9, 'h', 4), plastic(col, .22) if col != 'white' else white(), (0, 0), 2), 26)
