"""Extract a bare-bones unit plan (walls, fixtures, door swings, room names) from an architectural PDF sheet.

Usage: python scripts/plans-extract.py <pdf> <x0> <y0> <x1> <y1> <out.svg> [--png out.png] [--label "A4"]

Walls are the gray filled wall layers (rendered solid charcoal); fixtures are thin solid black model lines;
door swings are curves. Dashed callout boxes, dimension strings, tag symbols, leaders and the title block
are dropped. Room names are re-set in the site's own type. The viewBox clips geometry past the unit box.
"""
import sys, re, json, os
import fitz

args = sys.argv[1:]
pdf = args[0]
x0, y0, x1, y1 = map(float, args[1:5])
out_svg = args[5]
png = args[args.index('--png') + 1] if '--png' in args else None
label = args[args.index('--label') + 1] if '--label' in args else ''

ROOM_WORDS = re.compile(r'^(LIVING( ROOM| SPACE)?|BEDROOM( \d)?|KITCHEN|BATH(ROOM)?|CLO(SET)?|WIC|W/D(,? ?MECH)?|BALCONY|TERRACE|ENTRY|DINING)$')
PRETTY = {'LIVING SPACE': 'Living', 'LIVING ROOM': 'Living', 'LIVING': 'Living', 'CLO': 'Closet', 'CLOSET': 'Closet', 'WIC': 'Walk-in closet',
          'W/D,MECH': 'W/D', 'W/D, MECH': 'W/D', 'W/DMECH': 'W/D', 'W/D': 'W/D', 'BATHROOM': 'Bath', 'BATH': 'Bath'}

doc = fitz.open(pdf)
page = doc[0]
box = fitz.Rect(x0, y0, x1, y1)
W0, H0 = x1 - x0, y1 - y0
pad = fitz.Rect(x0 - 6, y0 - 6, x1 + 6, y1 + 6)

# Text inside the box: room names are kept; everything else (tags, dimensions, callouts) marks geometry to drop.
rooms, junk = [], []
for b in page.get_text('dict')['blocks']:
    for line in b.get('lines', []):
        for span in line['spans']:
            t = span['text'].strip().upper()
            bx = fitz.Rect(span['bbox'])
            if not bx.intersects(pad) or not t:
                continue
            if ROOM_WORDS.match(t) and box.contains(bx):
                rooms.append((PRETTY.get(t, t.title()), (bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2))
            elif not re.match(r'^\d+ SF$', t):
                junk.append(bx)

def near_junk(r, grow=3):
    g = fitz.Rect(r.x0 - grow, r.y0 - grow, r.x1 + grow, r.y1 + grow)
    return any(g.intersects(j) for j in junk)

def seg_hits(p1, p2):
    r = fitz.Rect(min(p1.x, p2.x), min(p1.y, p2.y), max(p1.x, p2.x), max(p1.y, p2.y))
    return r.intersects(pad)

polys, walls, fixtures, arcs = [], [], [], []
for d in page.get_drawings():
    rect = d.get('rect')
    if rect is None or not rect.intersects(pad):
        continue
    dashes = d.get('dashes')
    dashed = bool(dashes) and dashes not in ('[] 0', '[]')
    w = d.get('width') or 0
    fill = d.get('fill')
    color = d.get('color')
    items = d['items']
    small = rect.width < 30 and rect.height < 30
    if small and near_junk(rect):
        continue  # tag hexagons, callout circles, dimension ticks
    if fill is not None:
        g = max(fill)
        area = rect.width * rect.height
        if area > 0.5 * W0 * H0:
            continue  # page masks
        thin = min(rect.width, rect.height) <= 16
        is_wall = 0.25 <= g <= 0.97 and (thin or area < 150)
        is_solid = g < 0.25 and area < 150
        if not (is_wall or is_solid):
            continue  # shaft, closet and hatch fills are not walls
        pts, prev = [], None
        for it in items:
            if it[0] == 'l':
                if prev is None or abs(it[1].x - prev.x) > 0.05 or abs(it[1].y - prev.y) > 0.05:
                    if len(pts) >= 3: polys.append(pts)
                    pts = [(it[1].x, it[1].y)]
                pts.append((it[2].x, it[2].y)); prev = it[2]
            elif it[0] == 're':
                if len(pts) >= 3: polys.append(pts)
                pts, prev = [], None
                r = it[1]
                polys.append([(r.x0, r.y0), (r.x1, r.y0), (r.x1, r.y1), (r.x0, r.y1)])
            elif it[0] == 'c':
                if prev is None: pts = [(it[1].x, it[1].y)]
                pts.append((it[4].x, it[4].y)); prev = it[4]
        if len(pts) >= 3: polys.append(pts)
        continue
    if dashed or color is None:
        continue
    is_black = max(color) < 0.15
    for it in items:
        if it[0] == 'l':
            p1, p2 = it[1], it[2]
            if not seg_hits(p1, p2):
                continue
            if w >= 1.1 and is_black:
                walls.append((p1.x, p1.y, p2.x, p2.y))
            elif is_black and w > 0:
                fixtures.append((p1.x, p1.y, p2.x, p2.y))
        elif it[0] == 're' and w > 0 and is_black:
            r = it[1]
            if not r.intersects(pad):
                continue
            tgt = walls if w >= 1.1 else fixtures
            tgt += [(r.x0, r.y0, r.x1, r.y0), (r.x1, r.y0, r.x1, r.y1), (r.x1, r.y1, r.x0, r.y1), (r.x0, r.y1, r.x0, r.y0)]
        elif it[0] == 'c' and is_black:
            p1, c1, c2, p2 = it[1], it[2], it[3], it[4]
            if seg_hits(p1, p2):
                arcs.append((p1.x, p1.y, c1.x, c1.y, c2.x, c2.y, p2.x, p2.y))

f = lambda v: f'{v:.1f}'
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{f(x0)} {f(y0)} {f(W0)} {f(H0)}" role="img" aria-label="Floor plan {label}">',
       '<style>.p{fill:#33302B}.w{stroke:#33302B;stroke-width:1.4;stroke-linecap:square;fill:none}.x{stroke:#33302B;stroke-width:0.55;stroke-linecap:round;stroke-linejoin:round;fill:none;opacity:.8}.a{stroke:#33302B;stroke-width:0.55;fill:none;opacity:.55}.t{font-family:Montserrat,system-ui,sans-serif;font-size:7.5px;font-weight:600;letter-spacing:1px;fill:#6B6A67;text-anchor:middle;text-transform:uppercase}</style>',
       '<g class="p">' + ''.join('<polygon points="' + ' '.join(f'{f(x)},{f(y)}' for x, y in poly) + '"/>' for poly in polys) + '</g>',
       '<path class="w" d="' + ' '.join(f'M{f(a)} {f(b)}L{f(c)} {f(d)}' for a, b, c, d in walls) + '"/>',
       '<path class="x" d="' + ' '.join(f'M{f(a)} {f(b)}L{f(c)} {f(d)}' for a, b, c, d in fixtures) + '"/>',
       '<path class="a" d="' + ' '.join(f'M{f(a)} {f(b)}C{f(c)} {f(d)} {f(e)} {f(g)} {f(h)} {f(i)}' for a, b, c, d, e, g, h, i in arcs) + '"/>']
for t, cx, cy in rooms:
    svg.append(f'<text class="t" x="{f(cx)}" y="{f(cy + 2.6)}">{t}</text>')
svg.append('</svg>')
os.makedirs(os.path.dirname(out_svg) or '.', exist_ok=True)
open(out_svg, 'w', encoding='utf-8').write('\n'.join(svg))
print(json.dumps({'label': label, 'polys': len(polys), 'walls': len(walls), 'fixtures': len(fixtures), 'arcs': len(arcs), 'rooms': [r[0] for r in rooms]}))
if png:
    page.get_pixmap(dpi=96, clip=box).save(png)
