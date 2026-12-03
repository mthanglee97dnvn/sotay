"""Traces the white MThanglee logo (scripts/brand/logo-white.png: the logo is transparent, the rest white) into one SVG
path for the splash screen (#splash in index.html). Subpaths go left to right, so the outline "writes" the logo in order.
Run once when the logo changes: pip install potracer pillow numpy; python3 scripts/make-splash-logo.py > path.txt"""
import re, sys
import numpy as np, potrace
from PIL import Image, ImageFilter

S = 2  # trace at 2x and write integer coordinates in a 2000-wide viewBox
im = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'scripts/brand/logo-white.png').convert('RGBA')
# A light blur first: the source edges are grainy, and tracing the grain costs kilobytes and looks rough.
alpha = np.array(im.getchannel('A').resize((im.width * S, im.height * S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2)))
curves = potrace.Bitmap(alpha < 128).trace(turdsize=12, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=1.0)
n = lambda v: str(round(v))
out = []
for c in curves:
    d = [f'M{n(c.start_point.x)} {n(c.start_point.y)}']
    for s in c.segments:
        d.append(f'L{n(s.c.x)} {n(s.c.y)}L{n(s.end_point.x)} {n(s.end_point.y)}' if s.is_corner
                 else f'C{n(s.c1.x)} {n(s.c1.y)} {n(s.c2.x)} {n(s.c2.y)} {n(s.end_point.x)} {n(s.end_point.y)}')
    out.append(''.join(d) + 'Z')
minx = lambda p: min(int(x) for x in re.findall(r'[MLC](-?\d+)', p))
print(''.join(sorted(out, key=minx)))
