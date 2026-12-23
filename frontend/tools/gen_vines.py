#!/usr/bin/env python3
"""Generates Art Nouveau vine path data (whiplash stem, lens leaves, spiral tendrils).
Standard library only. Output: a JS module that the <Vine /> component animates.
Usage: python3 gen_vines.py [output_path]   (default: ../src/assets/ornaments/vines.js)
Deterministic: same seeds give the same drawing. Edit SPECS to change shapes."""
import math, os, random, sys

def f1(v): return ("%.1f" % v).rstrip("0").rstrip(".")
def P(p): return f1(p[0]) + " " + f1(p[1])

def cr_path(pts):
    """Catmull-Rom through pts, written as cubic Beziers."""
    n = len(pts); d = "M" + P(pts[0])
    for i in range(n - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, n - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += "C" + P(c1) + " " + P(c2) + " " + P(p2)
    return d

def bez(p0, p1, p2, p3, t):
    u = 1 - t
    return tuple(u*u*u*p0[k] + 3*u*u*t*p1[k] + 3*u*t*t*p2[k] + t*t*t*p3[k] for k in (0, 1))

def lens(base, ang, length, width):
    d = (math.cos(ang), math.sin(ang)); n = (-d[1], d[0])
    at = lambda a, b: (base[0] + d[0]*a*length + n[0]*b*width, base[1] + d[1]*a*length + n[1]*b*width)
    return [base, at(.30, 1), at(.78, .62), at(1, 0), at(.78, -.62), at(.30, -1)]

def lens_d(q):
    return "M" + P(q[0]) + "C" + P(q[1]) + " " + P(q[2]) + " " + P(q[3]) + "C" + P(q[4]) + " " + P(q[5]) + " " + P(q[0]) + "Z"

def lens_origin(q):
    pts = []
    for a, b, c, e in ((q[0], q[1], q[2], q[3]), (q[3], q[4], q[5], q[0])):
        pts += [bez(a, b, c, e, i / 12) for i in range(13)]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    w = (max(xs) - min(xs)) or 1; h = (max(ys) - min(ys)) or 1
    cl = lambda v: round(max(0, min(1, v)), 2)
    return cl((q[0][0] - min(xs)) / w), cl((q[0][1] - min(ys)) / h)

def spiral(pt, ang, side, R, turns=1.25, n=26):
    nx, ny = -math.sin(ang) * side, math.cos(ang) * side
    C = (pt[0] + nx * R, pt[1] + ny * R)
    phi0 = math.atan2(-ny, -nx); k = math.log(4) / (turns * 2 * math.pi)
    out = []
    for i in range(n + 1):
        th = turns * 2 * math.pi * i / n; r = R * math.exp(-k * th)
        a = phi0 + side * th
        out.append((C[0] + r * math.cos(a), C[1] + r * math.sin(a)))
    return out

def along(pts, frac):
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    tot = sum(seg); target = frac * tot; acc = 0
    for i, s in enumerate(seg):
        if acc + s >= target or i == len(seg) - 1:
            t = (target - acc) / s if s else 0; a, b = pts[i], pts[i + 1]
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), math.atan2(b[1] - a[1], b[0] - a[0])
        acc += s

def build(spec):
    rnd = random.Random(spec["seed"]); W, H = spec["w"], spec["h"]; N = 40
    horiz = spec["kind"] == "break"
    half = []
    for i in range(N + 1):
        s = i / N
        if horiz:   # left end -> centre; cos keeps the centre tangent flat so the mirrored half joins smoothly
            u = 1 - s                                   # distance from centre, 0..1
            amp = spec["amp"] * (0.4 + 0.6 * u ** 0.6)  # taper toward the centre
            half.append(((W / 2) * s, H / 2 + amp * (math.cos(spec["freq"] * math.pi * u) - 0.3)))
        else:       # bottom -> top
            amp = spec["amp"] * (1 - 0.55 * s)
            half.append((W / 2 + amp * math.sin(spec["freq"] * 2 * math.pi * s + spec["phase"]), 24 + (H - 36) * (1 - s)))
    if horiz:
        pts = half[:] + [(W - x, y) for x, y in reversed(half[:-1])]
    else:
        pts = half
    path_pts = pts[::2] if len(pts) > 30 else pts
    if path_pts[-1] != pts[-1]: path_pts.append(pts[-1])
    leaves, tend = [], []
    n = spec["leaves"]
    for j in range(n):
        frac = (0.10 + 0.82 * j / max(n - 1, 1)) * (0.5 if horiz else 1.0)
        base, ang = along(pts, frac); side = 1 if j % 2 == 0 else -1
        size = spec["leaf"] * (1 - 0.35 * (frac * (2 if horiz else 1))) * rnd.uniform(.88, 1.12)
        q = lens(base, ang + side * rnd.uniform(.75, 1.05), size, size * .34)
        items = [(q, frac)]
        if horiz:
            qm = [(W - p[0], p[1]) for p in q]
            items.append((qm, 1 - frac))
        for qq, at in items:
            ox, oy = lens_origin(qq)
            leaves.append({"d": lens_d(qq), "ox": ox, "oy": oy, "at": round(at, 3)})
    for frac, side, R in spec["tendrils"]:
        f = frac * (0.5 if horiz else 1.0)
        base, ang = along(pts, f)
        sp = spiral(base, ang, side, R)
        items = [(sp, f)]
        if horiz: items.append(([(W - x, y) for x, y in sp], 1 - f))
        for s_, at in items:
            tend.append({"d": cr_path(s_), "at": round(at, 3)})
    if horiz:
        c = (W / 2, pts[len(pts) // 2][1]); h = spec["bud"]
        q = [(c[0], c[1] - h), (c[0] + h * .55, c[1] - h * .4), (c[0] + h * .55, c[1] + h * .4), (c[0], c[1] + h),
             (c[0] - h * .55, c[1] + h * .4), (c[0] - h * .55, c[1] - h * .4)]
        leaves.append({"d": lens_d([q[0], q[1], q[2], q[3], q[4], q[5]]), "ox": .5, "oy": .5, "at": .5})
    return {"viewBox": "0 0 %d %d" % (W, H), "stem": cr_path(path_pts), "tendrils": tend, "leaves": leaves}

SPECS = {
    "side":   dict(kind="side", w=120, h=600, seed=11, amp=34, freq=1.6, phase=0.4, leaves=7, leaf=36,
                   tendrils=[(0.44, -1, 10), (0.715, 1, 10), (0.985, 1, 12)]),
    "column": dict(kind="side", w=240, h=520, seed=23, amp=62, freq=1.35, phase=0.0, leaves=7, leaf=58,
                   tendrils=[(0.44, 1, 16), (0.715, -1, 18), (0.985, -1, 20)]),
    "break":  dict(kind="break", w=600, h=64, seed=5, amp=15, freq=1.5, bud=14, leaves=3, leaf=30,
                   tendrils=[(0.04, 1, 7), (0.55, -1, 6)]),
}

def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "..", "src", "assets", "ornaments", "vines.js")
    lines = ["// Generated by frontend/tools/gen_vines.py - do not edit by hand. Re-run the script to change shapes.",
             "export const VINES = {"]
    import json
    for name, spec in SPECS.items():
        lines.append("  %s: %s," % (name, json.dumps(build(spec), separators=(",", ":"))))
    lines.append("};\n")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    open(out, "w").write("\n".join(lines))
    print("wrote", out)

if __name__ == "__main__":
    main()
