"""Inspect an architectural plan PDF: render a preview, report vector drawing stats and unit label positions.
Usage: python scripts/plans-inspect.py "<pdf>" <out-dir>
"""
import sys, collections, os
import fitz  # PyMuPDF

pdf, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
doc = fitz.open(pdf)
page = doc[0]
print('page rect', page.rect, 'rotation', page.rotation)
name = os.path.splitext(os.path.basename(pdf))[0].split(' ')[0]
page.get_pixmap(dpi=45).save(os.path.join(out, f'{name}-page.png'))
dr = page.get_drawings()
print('drawings', len(dr))
w = collections.Counter(round((d.get('width') or 0), 2) for d in dr)
print('stroke widths (pt): ', w.most_common(14))
print('with fill', sum(1 for d in dr if d.get('fill')), ' stroke colors', collections.Counter(str(d.get('color')) for d in dr).most_common(5))
items = collections.Counter(it[0] for d in dr for it in d['items'])
print('item kinds', items.most_common())
for b in page.get_text('blocks'):
    t = b[4].strip().replace('\n', ' ')
    if (t.startswith('UNIT') and len(t) < 40) or t in ('KITCHEN', 'BATHROOM', 'ELEVATOR', 'CORRIDOR', 'BALCONY', 'LOBBY'):
        print([round(x) for x in b[:4]], t)
