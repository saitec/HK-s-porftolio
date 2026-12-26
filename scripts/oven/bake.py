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
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/toys'; OUT.mkdir(parents=True, exist_ok=True)
D = json.loads((ROOT / 'src/data/toys.json').read_text())
PAGE = np.array([250, 249, 251]) / 255   # the light page (--paper)
DRAFT = '--draft' in sys.argv
only = [a for a in sys.argv[1:] if not a.startswith('-')]
SAMPLES = 20 if DRAFT else 40
SCALE = 0.8 if DRAFT else 2

def render(w, h, build, page, samples):
    shop.PAPER[0] = page
    reset(w, h, samples, SCALE); ground()
    if build: build()
    f = tempfile.mktemp('.png'); shoot(f)
    return np.asarray(Image.open(f).convert('RGB') if False else Image.open(f)).astype(float)[..., :3] / 255
lin = lambda v: np.where(v <= .04045, v / 12.92, ((np.maximum(v, 0) + .055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)

def bake(name, w, h, build, margin=None, quality=86):
    """w, h: the thing itself, in css px; margin: room round it for its shadow"""
    if only and not any(name.startswith(o) for o in only): return
    t = time.time(); margin = D['margin'] if margin is None else margin
    W, H = w + margin * 2, h + margin * 2
    blank = lin(render(W, H, None, (0.955, 0.95, 0.965), 12)).mean(2, keepdims=True)
    gain = lin(PAGE) / blank
    on_white = srgb(lin(render(W, H, build, (0.955, 0.95, 0.965), SAMPLES)) * gain)
    on_black = srgb(lin(render(W, H, build, (0, 0, 0), SAMPLES)) * gain)
    # by the colour that gets through least: exact on white, and on black the plastic glows a little
    a = 1 - ((on_white - on_black) / PAGE).min(2)
    a = np.clip((a - .024) / .976, 0, 1)
    ink = on_white - (1 - a)[..., None] * PAGE            # right on white, and true enough on black
    ink = np.clip(ink, 0, None); a = np.clip(np.maximum(a, ink.max(2)), 0, 1); a[a < .008] = 0
    # fade the last few pixels, so a shadow never ends in a line
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; edge = np.minimum.reduce([x, y, a.shape[1] - 1 - x, a.shape[0] - 1 - y]) / (margin * SCALE * .7)
    k = np.clip(edge, 0, 1); k = k * k * (3 - 2 * k); a = a * k; ink = ink * k[..., None]
    rgb = np.where(a[..., None] > 0, ink / np.maximum(a, 1e-4)[..., None], 0)
    im = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + .5).astype('uint8'), 'RGBA')
    im.save(OUT / f'{name}.webp', quality=quality, method=6, alpha_quality=92 if quality > 80 else 80)
    print(f'{name}: {im.size}, {(OUT / f"{name}.webp").stat().st_size // 1024} KB, {time.time() - t:.0f} s', flush=True)

def screen_glass(): return mat('glass', Base_Color=(.003, .006, .004), Roughness=.42, Specular_IOR_Level=.25)

# ---------------------------------------------------------------- the device
def device(L):
    W, H = L['size']; X = lambda x: x - W / 2; Y = lambda y: H / 2 - y; k = L['rim']
    def build():
        loft('shell', rrect(W, H, L['corner']), tray(k, 5, 40), plastic('clear', .5))
        e = 24 * k + 8
        # ribs, moulded into the floor
        p = plastic('clear', .5)
        for x0, y0, x1, y1 in L['ribs']: loft('rib', rrect(abs(x1 - x0) + 5, abs(y1 - y0) + 5, 2.4), [(0, 0), (.4, 9), (1.4, 10)], p, (X((x0 + x1) / 2), Y((y0 + y1) / 2)), 4)
        for x, y in L['screws']: screw(X(x), Y(y), L['screw'], 5, m=steel())
        # speaker: a white plate with a hole for every note
        x, y, cell = L['speaker']; cols, rows = 50, 23; w, h = cols * cell, rows * cell
        plate = Polygon(rrect(w + cell * 3, h + cell * 3, cell * 2.2) + [w / 2, h / 2])
        plate = Polygon(plate.exterior.coords, [[(cell * (c + .5) + cell * .29 * math.cos(q * math.pi / 6), cell * (r_ + .5) + cell * .29 * math.sin(q * math.pi / 6)) for q in range(12)] for r_ in range(rows) for c in range(cols)])
        cutout(plate, 9, white(), (X(x), Y(y + h)), 5, .5)
        loft('dark', rrect(w + cell, h + cell, 3), [(0, 0), (0, 1)], black(), (X(x + w / 2), Y(y + h / 2)), 5.2)
        # screen: glass in a black frame
        x, y, w, h = L['screen']
        frame = Polygon(rrect(w + 16, h + 16, 15)).difference(Polygon(rrect(w - 2, h - 2, 8)))
        cutout(frame, 20, black(), (X(x + w / 2), Y(y + h / 2)), 5, 2)
        loft('glass', rrect(w, h, 8), [(0, 0), (0, 9)], screen_glass(), (X(x + w / 2), Y(y + h / 2)), 5)
        # wells for the keys, each with its plunger
        kw, kh = L['key']
        for x, y in L['keys']:
            loft('well', rrect(kw + 7, kh + 7, 13), [(0, 0), (0, 7), (1.5, 9), (4, 9), (5, 8), (5.6, 1)], p, (X(x + kw / 2), Y(y + kh / 2)), 4.6)
            loft('plunger', disc(kh * .13), [(0, 0), (0, 10), (1, 11)], white(), (X(x + kw / 2), Y(y + kh / 2)), 5)
        # posts for the knobs and the wheels they turn
        for x, y in L['knobs'] + L['wheels']: loft('post', disc(7), [(0, 0), (0, 14), (1, 15)], steel(), (X(x), Y(y)), 5)
        # the switch: a slot
        x, y, w, h = L['switch']
        cutout(Polygon(rrect(w + 10, h + 10, 9)).difference(Polygon(rrect(w, h, 5))), 12, white(), (X(x + w / 2), Y(y + h / 2)), 5, 1.4)
        loft('slot', rrect(w, h, 5), [(0, 0), (0, 1)], black(), (X(x + w / 2), Y(y + h / 2)), 5.2)
        for x, y, w, r_ in L.get('motors', []):
            rod(X(x - w / 2), Y(y), X(x + w / 2), Y(y), 5 + r_, r_, steel())
            for s in (-1, 1): rod(X(x + s * w * .5), Y(y), X(x + s * w * .36), Y(y), 5 + r_, r_ * 1.12, white())
        for col, pts in L['wires']:
            P = np.array([[X(a), Y(b)] for a, b in pts], float); n = []
            for i in range(len(P) - 1):     # a smooth line through the points
                p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
                for q in range(14): u = q / 14; n.append(.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
            tube('wire', [(*q, 8.5) for q in n + [P[-1]]], 2.1, solid(col))
    return build

def key(col, w, h, solid_=False):
    def build():
        if solid_:   # the last one is a plain red button
            return loft('cap', rrect(w, h, 11), [(0, 0), (0, 26)] + arc(0, 26, 5, 32, 'v') + arc(5, 32, 10, 30, 'h', 3), solid('red'), (0, 0), 3)
        spiral(0, 0, 5, h * .27, h * .22, 11, 4, 1.9, steel()); loft('foot', disc(h * .13), [(0, 0), (0, 11), (1, 12)], white(), (0, 0), 4)
        loft('cap', rrect(w, h, 16), tray(.42, 5, 21), plastic(col, .17 if col != 'clear' else .4), (0, 0), 17)
    return build

def knob(col):
    def build():
        r = 50; gear(0, 0, r, 24, white(), 6, 9)
        k = 72; pts = [((36 - (i % 4 > 1) * 1.6) * math.cos(2 * math.pi * i / (k * 4)), (36 - (i % 4 > 1) * 1.6) * math.sin(2 * math.pi * i / (k * 4))) for i in range(k * 4)]
        m = solid(col) if col != 'steel' else steel(True)
        if col != 'steel':
            m = steel(True); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.95, .16, .015, 1)
        cutout(Polygon(pts), 24, m, (0, 0), 15, 1.6)
    return build
def fan():
    gear(0, 0, 33, 16, white(), 6, 7)
    p = plastic('aqua', .10)
    for i in range(4):
        a = math.pi / 2 * i; blade = [(6, -3), (15, -11), (26, -9), (28, 0), (24, 6), (14, 5), (6, 3)]
        q = Polygon(blade).buffer(3).buffer(-1.5); c = np.array(q.exterior.coords)[:-1]; c = c if q.exterior.is_ccw else c[::-1]
        loft('blade', c @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]), [(0, 0), (0, 6), (1.2, 7.5)], p, (0, 0), 15)
    screw(0, 0, 8, 22, 45)
def clockwheel():
    gear(0, 0, 33, 16, white(), 6, 7)
    half = lambda s: Polygon([(24 * math.cos(t), 24 * math.sin(t)) for t in np.linspace(s, s + math.pi, 40)])
    cutout(half(0), 8, solid('orange'), (0, 0), 14, 1.2); cutout(half(math.pi), 8, solid('purple'), (0, 0), 14, 1.2); screw(0, 0, 8, 22, 45)
def thumb(): loft('thumb', rrect(24, 32, 7), [(0, 0), (0, 14)] + arc(0, 14, 3, 18, 'v') + arc(3, 18, 6.4, 16, 'h', 4), solid('orange'), (0, 0), 4)

for name in ('wide', 'tall'):
    L = D[name]; bake(f'device-{name}', *L['size'], device(L), D['shade'], 64)
    for i, col in enumerate(D['colours']): bake(f'key-{name}-{i + 1}', *L['key'], key(col, *L['key'], col == 'red'))
bake('knob-wind', 100, 100, knob('orange')); bake('knob-hour', 100, 100, knob('steel'))
bake('fan', 66, 66, fan); bake('clockwheel', 66, 66, clockwheel); bake('thumb', 24, 32, thumb)

# ---------------------------------------------------------------- the sky
def cloud(lobes, inside):
    def build():
        s = unary_union([Point(x, y).buffer(r, 64) for x, y, r in lobes]); x0, y0, x1, y1 = s.bounds
        s = s.intersection(box(x0, 34, x1, y1)).buffer(16, 32).buffer(-16, 32).buffer(-30, 48).buffer(30, 48)
        c = np.array(s.exterior.coords)[:-1]; c = c if s.exterior.is_ccw else c[::-1]
        d = np.cumsum(np.r_[0, np.linalg.norm(np.diff(np.vstack([c, c[:1]]), axis=0), axis=1)]); n = 420; q = np.linspace(0, d[-1], n, endpoint=False)
        c = np.stack([np.interp(q, d, np.r_[c[:, i], c[0, i]]) for i in (0, 1)], 1)
        x0, y0, x1, y1 = s.bounds; mx, my = (x0 + x1) / 2, (y0 + y1) / 2; c -= [mx, my]
        loft('cloud', c, tray(.78, 5, 32), plastic('clear', .5), (0, 0)); inside(lambda x, y: (x - mx, y - my))
    return build
def rain(at):
    """Drops on springs, waiting"""
    for i, x in enumerate((105, 150, 195, 240)):
        X, Y = at(x, 118 - (i % 2) * 6); rod(X - 0, Y, X, Y - 26, 11, 1.6, steel()); coil(X, Y, X, Y - 24, 12, 5, 6, 1.1, steel())
        t = np.linspace(0, 2 * math.pi, 40, endpoint=False); d = np.stack([9 * np.sin(t) * np.sin(t / 2) ** 1.4 * 1.15, 13 * np.cos(t)], 1)[::-1]
        loft('drop', d, [(0, 0), (0, 5), (1.5, 9), (4, 11)], plastic('aqua', .10), (X, Y - 37), 6)
    X, Y = at(172, 128); rod(X - 84, Y, X + 84, Y, 12, 3.2, steel())
    for x, y in ((66, 72), (284, 72), (132, 160)): screw(*at(x, y), 9, 5)
def vane(at):
    X, Y = at(150, 92); gear(X, Y, 34, 20, white(), 6, 8, 0, 4); screw(X, Y, 8, 14)
    X, Y = at(203, 76); gear(X, Y, 22, 13, steel(), 6, 8, 9); screw(X, Y, 6, 14)
    for x, y in ((64, 62), (262, 62)): screw(*at(x, y), 8, 5)
def small(at):
    X, Y = at(90, 72); spiral(X, Y, 7, 3, 15, 0, 3, 1.5, steel())
C = D['clouds']
bake('cloud-rain', *C['rain'], cloud([(70, 80, 48), (132, 122, 62), (212, 118, 56), (276, 78, 46), (175, 80, 60)], rain))
bake('cloud-vane', *C['vane'], cloud([(66, 74, 42), (128, 98, 58), (200, 86, 48), (256, 70, 36), (160, 70, 44)], vane))
bake('cloud-small', *C['small'], cloud([(56, 60, 27), (92, 74, 36), (128, 60, 26)], small))
def sun():
    r, n = 78, 12; q = unary_union([Point(0, 0).buffer(r * .78, 64)] + [Polygon([(0, -13), (r * 1.18, -8), (r * 1.18, 8), (0, 13)]).buffer(3) for _ in [0]])
    from shapely.affinity import rotate as turn
    ray = Polygon([(40, -14), (r * 1.16, -6), (r * 1.22, 0), (r * 1.16, 6), (40, 14)]).buffer(4)
    q = unary_union([Point(0, 0).buffer(r * .76, 64)] + [turn(ray, 30 * i, origin=(0, 0)) for i in range(n)]).buffer(7, 24).buffer(-14, 24).buffer(7, 24)
    c = np.array(q.exterior.coords)[:-1]; c = c if q.exterior.is_ccw else c[::-1]
    d = np.cumsum(np.r_[0, np.linalg.norm(np.diff(np.vstack([c, c[:1]]), axis=0), axis=1)]); g = np.linspace(0, d[-1], 720, endpoint=False)
    c = np.stack([np.interp(g, d, np.r_[c[:, i], c[0, i]]) for i in (0, 1)], 1)
    loft('sun', c, [(1, 0), (0, 3), (0, 14)] + arc(0, 14, 5, 22, 'v'), plastic('orange', .30), (0, 0))
    loft('ring', disc(56), [(0, 0), (0, 8)] + arc(0, 8, 4, 12, 'v') + [(7, 12)] + arc(7, 12, 11, 7, 'h'), solid('yellow'), (0, 0), 22)
    gear(0, 0, 36, 20, white(), 30, 8, 0, 4); cutout(Point(0, 0).buffer(15, 48), 12, steel(True), (0, 0), 36, 1.4)
bake('sun', 200, 200, sun)
def moon():
    loft('moon', disc(76, 160), tray(.8, 5, 32), plastic('purple', .62), (0, 0)); p = plastic('purple', .5)
    for x, y, r in ((-22, 22, 15), (20, 30, 8), (26, -10, 18), (-14, -24, 10), (-38, -8, 6), (4, 2, 6)): loft('crater', disc(r, 64), [(0, 0), (0, 5)] + arc(0, 5, 2.4, 8, 'v') + arc(2.4, 8, 5, 1, 'h'), p, (x, y), 4.8)
    screw(-22, 22, 7, 5)
bake('moon', 152, 152, moon)

# ---------------------------------------------------------------- cases and buttons: stretched to any size by border-image
def case(col):
    def build():
        loft('case', rrect(240, 240, 44), tray(.72, 4, 32), plastic(col, .40 if col != 'clear' else .5))
        for sx in (-1, 1):
            for sy in (-1, 1): screw(sx * 88, sy * 88, 8, 4, 20 + 40 * sx + 15 * sy)
    return build
def pill(col):
    def build():
        if col == 'red': return loft('cap', rrect(120, 60, 15), [(0, 0), (0, 14)] + arc(0, 14, 5, 20, 'v'), solid('red'), (0, 0))
        loft('pill', rrect(120, 60, 17), tray(.44, 5, 21), plastic(col, .17 if col != 'clear' else .4), (0, 0), 1)
    return build
def well():
    cutout(Polygon(rrect(120, 60, 16)).difference(Polygon(rrect(108, 48, 10))), 12, white(), (0, 0), 0, 2); loft('glass', rrect(110, 50, 10), [(0, 0), (0, 4)], screen_glass())
for c in ('aqua', 'orange', 'purple', 'lime'): bake(f'case-{c}', 240, 240, case(c))
for c in ('clear', 'aqua', 'orange', 'purple', 'pink', 'lime', 'yellow', 'red'): bake(f'pill-{c}', 120, 60, pill(c), 34)
bake('well', 120, 60, well, 34)
bake('bar', 160, 80, lambda: loft('bar', rrect(160, 80, 24), tray(.5, 4, 26), plastic('clear', .5)))
bake('fader', 34, 50, lambda: (loft('fader', rrect(34, 50, 12), [(0, 0), (0, 12)] + arc(0, 12, 4, 17, 'v') + arc(4, 17, 11, 13, 'h'), white()), loft('line', rrect(3.4, 30, 1.6), [(0, 0), (0, 4)], solid('orange'), (0, 0), 12)), 20)
