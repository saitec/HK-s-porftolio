"""See-through plastic toys, modelled in code and ray traced with Blender's Cycles.
Units: 1 = 100 px of the finished picture. x right, y up, z towards the eye."""
import math, sys, os
import bpy, bmesh
import numpy as np
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union

U = 0.01
EDGE = .20
AMBIENT = 0.42
COL = {  # what is left of the light after a thick wall of it (linear)
    'aqua': (0.01, 0.42, 0.62), 'clear': (0.58, 0.60, 0.61), 'orange': (0.95, 0.24, 0.004), 'purple': (0.22, 0.05, 0.62),
    'lime': (0.42, 0.72, 0.01), 'pink': (0.80, 0.04, 0.16), 'smoke': (0.30, 0.32, 0.36), 'red': (0.95, 0.03, 0.02), 'yellow': (1.0, 0.75, 0.02),
}

def reset(w, h, samples=32, scale=2.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 14; c.transmission_bounces = 14; c.glossy_bounces = 6; c.transparent_max_bounces = 24
    c.caustics_reflective = False; c.caustics_refractive = True; c.blur_glossy = 0.6; c.sample_clamp_indirect = 6
    sc.render.resolution_x, sc.render.resolution_y = int(w * scale), int(h * scale)
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(w, h) * U; cam.location = (0, 0, 20)
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
    # A pale room for matt things to sit in; shiny things see a dark one with a bright ceiling panel
    nt = world.node_tree; n = nt.nodes; L = nt.links; bg = n['Background']; bg.inputs[0].default_value = (0.95, 0.96, 1, 1); bg.inputs[1].default_value = AMBIENT
    dark = n.new('ShaderNodeBackground'); tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); ramp = n.new('ShaderNodeValToRGB'); mx = n.new('ShaderNodeMixShader'); lp = n.new('ShaderNodeLightPath'); inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    L.new(tc.outputs['Generated'], sep.inputs[0]); L.new(sep.outputs['Z'], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].position = 0.0; e[0].color = (.05, .05, .06, 1); e[1].position = 1.0; e[1].color = (.75, .75, .78, 1)
    for at, v in ((.12, .03), (.2, .55), (.27, .03), (.42, .04), (.5, .75), (.57, .05), (.72, .10), (.8, .9), (.86, .12), (.95, .55)): q = e.new(at); q.color = (v, v, v*1.05, 1)
    L.new(ramp.outputs[0], dark.inputs[0]); dark.inputs[1].default_value = 1
    L.new(lp.outputs['Is Diffuse Ray'], inv.inputs[1]); L.new(inv.outputs[0], mx.inputs[0]); L.new(bg.outputs[0], mx.inputs[1]); L.new(dark.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], n['World Output'].inputs[0])
    def card(at, size, power, col=(1, 1, 1), sy=None, sparkle=False):
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size; l.energy = power; l.color = col
        o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = at; o.visible_diffuse = not sparkle
        d = -np.array(at, float); o.rotation_euler = __import__('mathutils').Vector(d).to_track_quat('-Z', 'Y').to_euler(); return o
    k = max(1.0, max(w, h) * U / 10)
    _m.clear()
    card((-4.6 * k, 6 * k, 12 * k), 4.4 * k, 620 * k * k, (1, .985, .96))
    card((7 * k, 3 * k, 6 * k), 1.2 * k, 150 * k * k, (.95, .97, 1), 6 * k)
    card((-1 * k, -8 * k, 5 * k), 7 * k, 60 * k * k, (1, 1, 1), 1.0 * k)
    # Thin bright strips: the crisp white lines along the edges
    card((-5 * k, 9 * k, 7 * k), .3 * k, 620 * k * k, (1, 1, 1), 5 * k, True)
    card((-9 * k, -1 * k, 8 * k), .28 * k, 480 * k * k, (1, 1, 1), 6 * k, True)
    return sc

def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    for key, v in k.items():
        s = p.inputs[key.replace('_', ' ')]
        s.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
    return m

_m = {}
def plastic(col, depth=0.34, rough=0.03, bump=True):
    """Clear plastic that colours the light more the further it goes; depth: how far (units) until it is COL"""
    key = ('p', col, depth, rough)
    if key in _m and _m[key].name in bpy.data.materials: return _m[key]
    m = bpy.data.materials.new('plastic ' + col); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; L = nt.links; n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    c = COL[col]; peak = max(c)
    glass = n.new('ShaderNodeBsdfPrincipled')
    
    # Steep walls swallow light: the thin dark lines that say "clear plastic"
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; edge = n.new('ShaderNodeValToRGB'); q = edge.color_ramp.elements
    q[0].position = .30; q[0].color = (1, 1, 1, 1); q[1].position = .92; q[1].color = (*[EDGE * (.35 + .65 * v / peak) for v in c], 1)
    L.new(lw.outputs['Facing'], edge.inputs[0]); L.new(edge.outputs[0], glass.inputs['Base Color'])
    glass.inputs['Transmission Weight'].default_value = 1
    glass.inputs['Roughness'].default_value = rough; glass.inputs['IOR'].default_value = 1.5
    # shadows: light goes through, coloured, and more strongly the steeper the wall
    tr = n.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*[0.45 + 0.55 * (v / peak) ** 0.55 * peak for v in c], 1)
    lp = n.new('ShaderNodeLightPath'); mx = n.new('ShaderNodeMixShader')
    L.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); L.new(glass.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    ab = n.new('ShaderNodeVolumeAbsorption'); sig = [-math.log(max(v, 0.012)) / depth for v in c]; s = max(sig)
    ab.inputs['Density'].default_value = s; ab.inputs['Color'].default_value = (*[1 - v / s for v in sig], 1)
    L.new(ab.outputs[0], out.inputs['Volume'])
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 0.8; b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.05; b.inputs['Distance'].default_value = 0.2
        L.new(t.outputs[0], b.inputs['Height']); L.new(b.outputs[0], glass.inputs['Normal'])
    _m[key] = m; return m

PAPER = [(0.955, 0.95, 0.965)]
def paper():
    return mat('paper', Base_Color=PAPER[0], Roughness=1.0, Specular_IOR_Level=0.0)
def white(): return mat('white', Base_Color=(0.74, 0.735, 0.72), Roughness=0.32, Subsurface_Weight=0.25, Subsurface_Scale=0.05)
def steel(spun=False):
    m = mat('steel', Base_Color=(0.62, 0.62, 0.63), Metallic=1.0, Roughness=0.2)
    if spun:
        p = m.node_tree.nodes['Principled BSDF']; p.inputs['Anisotropic'].default_value = 0.85; p.inputs['Roughness'].default_value = 0.34
        t = m.node_tree.nodes.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'; m.node_tree.links.new(t.outputs[0], p.inputs['Tangent'])
    return m
def black(): return mat('black', Base_Color=(0.02, 0.02, 0.022), Roughness=0.35)
def solid(col): return mat('solid ' + col, Base_Color=COL[col], Roughness=0.28, Coat_Weight=0.4, Coat_Roughness=0.1)

def obj(name, verts, faces, m, smooth=40, at=(0, 0, 0)):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    o.location = at; return o

def rrect(w, h, r, n=14):
    p = []
    for cx, cy, a in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n); p.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return np.array(p)
def disc(r, n=96): return np.array([(r * math.cos(2*math.pi*i/n), r * math.sin(2*math.pi*i/n)) for i in range(n)])

def loft(name, outline, profile, m, at=(0, 0), z=0, smooth=40):
    """outline: px, counter-clockwise. profile: [(inset, height)] px from the outside bottom, up and in. Closed both ends"""
    P = np.asarray(outline, float); P = P[np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > 0.05]
    profile = [p for i, p in enumerate(profile) if not i or math.dist(p, profile[i-1]) > 1e-3]; a = np.roll(P, 1, 0); b = np.roll(P, -1, 0)
    d1 = P - a; d2 = b - P; d1 /= np.linalg.norm(d1, axis=1)[:, None] + 1e-9; d2 /= np.linalg.norm(d2, axis=1)[:, None] + 1e-9
    nn = np.stack([-(d1 + d2)[:, 1], (d1 + d2)[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
    k = 1 / np.clip((nn * np.stack([-d1[:, 1], d1[:, 0]], 1)).sum(1), 0.3, 1)
    N = len(P); v = []; f = []
    for ins, zz in profile: v += [(*(p + n_ * ins * kk) * U, zz * U) for p, n_, kk in zip(P, nn, k)]
    for j in range(len(profile) - 1):
        for i in range(N): f.append((j*N+i, j*N+(i+1) % N, (j+1)*N+(i+1) % N, (j+1)*N+i))
    f.append(tuple(range(N))[::-1]); f.append(tuple((len(profile)-1)*N+i for i in range(N)))
    return obj(name, v, f, m, smooth, (at[0]*U, at[1]*U, z*U))

def arc(i0, z0, i1, z1, bulge, n=6):
    """a quarter-ellipse between two profile points; bulge 'v' leaves going up, 'h' leaves going across"""
    out = []
    for k in range(n + 1):
        t = math.pi / 2 * k / n
        out.append((i0 + (i1-i0) * (1-math.cos(t)), z0 + (z1-z0) * math.sin(t)) if bulge == 'v' else (i0 + (i1-i0) * math.sin(t), z0 + (z1-z0) * (1-math.cos(t))))
    return out

def tray(k=1.0, floor=6, top=34):
    """The wall every toy has: a fat bead, a groove, a second bead, two steps down, then a thin floor.
    Each turn of it is one more bright or dark line running round the edge"""
    # Its whole width is 36 * k: a corner has to be rounder than that, or the inside folds over itself
    q = lambda a: [(x * k, z) for x, z in a]; mid = floor + (top - floor) * .52; low = floor + (top - floor) * .2; g = min(7 * k, top * .2)
    return q([(1.6, 0), (0, 2.5)] + arc(0, top * .66, 5, top, 'v', 7) + [(7.4, top)] + arc(7.4, top, 9.4, top - g, 'h', 4) + arc(9.4, top - g, 11.6, top - 1, 'v', 4)
      + [(14, top - 1)] + arc(14, top - 1, 18.4, mid + 2, 'h', 6) + [(18.8, mid)] + [(21.6, mid)] + arc(21.6, mid, 24, low + 2, 'h', 5) + [(24.4, low)] + [(28, low)] + arc(28, low, 31, floor + 1, 'h', 4) + [(36, floor)])

def screw(x, y, r=14, z=6, turn=None, m=None):
    m = m or steel(); turn = turn if turn is not None else (x * 7 + y * 3) % 90
    a = math.radians(turn); s, w = r * .62, r * .19
    cross = [(w, w), (w, s), (-w, s), (-w, w), (-s, w), (-s, -w), (-w, -w), (-w, -s), (w, -s), (w, -w), (s, -w), (s, w)]
    c, si = math.cos(a), math.sin(a)
    hole = Polygon([(c*px - si*py, si*px + c*py) for px, py in cross])
    # head: a dome; the cross in it is a dark shape lying just on top, crisp at any size
    dome = loft('screw', disc(r, 48), [(0, 0)] + arc(0, 2, r*.5, r*.34, 'v', 7), m, (x, y), z)
    slot = mat('slot', Base_Color=(.02, .02, .024), Roughness=.9, Specular_IOR_Level=.05)
    cutout(hole.buffer(r*.05, 4), .8, slot, (x, y), z + r*.34 - .1, .2)
    boss = loft('boss', disc(r*1.25, 48), [(0, -1), (0, 1.5), (2, 3), (r*1.1, 3)], white(), (x, y), z-1.6); boss.data.materials[0] = steel()
    return dome

def tube(name, pts, r, m, sides=10, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r*U; cu.bevel_resolution = 4; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u = closed; s.use_smooth = True
    for q, p in zip(s.points, pts): q.co = (p[0]*U, p[1]*U, p[2]*U, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m); return o
def coil(x0, y0, x1, y1, z, r, turns, wire, m):
    a = np.array([x0, y0, z], float); b = np.array([x1, y1, z], float); d = b-a; L = np.linalg.norm(d); d /= L; u = np.array([-d[1], d[0], 0]); w = np.array([0, 0, 1.0])
    n = turns*28; pts = [a + d*L*i/n + r*(u*math.cos(2*math.pi*turns*i/n) + w*math.sin(2*math.pi*turns*i/n)) for i in range(n+1)]
    return tube('coil', pts, wire, m)
def rod(x0, y0, x1, y1, z, r, m): return tube('rod', [(x0, y0, z), (x1, y1, z)], r, m)
def spiral(x, y, z, r0, r1, h, turns, wire, m):
    n = turns*36; return tube('spiral', [(x + (r0+(r1-r0)*i/n)*math.cos(2*math.pi*turns*i/n), y + (r0+(r1-r0)*i/n)*math.sin(2*math.pi*turns*i/n), z+h*i/n) for i in range(n+1)], wire, m)
def cutout(poly, h, m, at=(0, 0), z=0, bevel=1.2):
    """A flat shape (shapely, holes and all) cut from a sheet h thick, with softened edges"""
    cu = bpy.data.curves.new('cutout', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = (h / 2 - bevel) * U; cu.bevel_depth = bevel * U; cu.bevel_resolution = 3; cu.offset = -bevel * U
    for ring in (g for q in getattr(poly, 'geoms', [poly]) for g in (q.exterior, *q.interiors)):
        c = np.array(ring.coords)[:-1]; s = cu.splines.new('POLY'); s.points.add(len(c) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, c): q.co = (p[0] * U, p[1] * U, 0, 1)
    o = bpy.data.objects.new('cutout', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m)
    o.location = (at[0] * U, at[1] * U, (z + h / 2) * U); return o
def gear(x, y, r, teeth, m, z=6, h=10, turn=0, spokes=0, extra=None):
    pts = []; t = min(r * .22, r * 3.6 / teeth)
    for i in range(teeth):
        for f_, rr in ((-.30, r - t), (-.15, r), (.15, r), (.30, r - t)):
            a = 2 * math.pi * (i + f_) / teeth + math.radians(turn); pts.append((rr * math.cos(a), rr * math.sin(a)))
    g = Polygon(pts)
    for i in range(spokes):
        a = 2 * math.pi * (i + .5) / spokes + math.radians(turn); g = g.difference(Point(math.cos(a) * r * .52, math.sin(a) * r * .52).buffer(r * .2))
    return cutout(g if extra is None else g.difference(extra), h, m, (x, y), z)
def ghost(o):
    """Not there, except for its shadow: for things that turn, whose picture has none"""
    o.visible_camera = o.visible_glossy = o.visible_transmission = o.visible_diffuse = False; return o
def rim(poly, m, h=26, floor=13, w=5, z=4, at=(0, 0)):
    """Any flat shape, holes too, as a raised edge round a lower middle"""
    cutout(poly.difference(poly.buffer(-w)), h, m, at, z, 1.8); cutout(poly.buffer(-w - .3), floor, m, at, z, 1)
def ground():
    s = 60; return obj('paper', [(-s, -s, -.02), (s, -s, -.02), (s, s, -.02), (-s, s, -.02)], [(0, 1, 2, 3)], paper())
def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.context.scene.render.image_settings.file_format = 'PNG'; bpy.context.scene.render.image_settings.color_depth = '16'; bpy.ops.render.render(write_still=True)
