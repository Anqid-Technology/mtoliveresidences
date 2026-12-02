#!/bin/sh
# Extracts every layout's bare-bones plan into public/plans/ and renders a contact sheet for review.
# The source PDFs stay outside the repo (private); only the stripped SVGs are published.
set -e
P="${PLANS_DIR:-/c/Users/milli/Downloads/a102typicalfloorplan}"
A100="$P/A100 - CELLAR FLOOR PLAN.pdf"
A101="$P/A101 - FIRST FLOOR PLAN.pdf"
A102="$P/A102 - TYPICAL FLOOR PLAN.pdf"
A104="$P/A104 - PENTHOUSE FLOOR PLAN.pdf"
mkdir -p public/plans reports/plans
ex() { python scripts/plans-extract.py "$1" $2 $3 $4 $5 "public/plans/$6.svg" --label "$6" 2>&1 | grep -v -i warn; }
ex "$A101" 1392 290 1728 752   S1
ex "$A100" 760  330 1328 720   S2
ex "$A102" 1360 752 1840 1200  A1
ex "$A102" 624  704 1200 1024  A2
ex "$A102" 624  320 1200 704   A3
ex "$A102" 1360 312 1840 752   A4
ex "$A102" 1168 1200 1840 1660 B1
ex "$A102" 624  1024 1168 1660 B2
ex "$A104" 1056 1056 1728 1440 P1
ex "$A104" 1040 540 1392 1104  P2
ex "$A104" 1450 360 1728 1056  P3
node -e '
const sharp = require("sharp");
(async () => {
  const ids = ["S1","S2","A1","A2","A3","A4","B1","B2","P1","P2","P3"];
  const tiles = [];
  for (const id of ids) {
    const buf = await sharp(`public/plans/${id}.svg`, { density: 110 }).resize({ width: 420, height: 420, fit: "contain", background: "#F7F0E9" }).flatten({ background: "#F7F0E9" }).png().toBuffer();
    const lab = Buffer.from(`<svg width="420" height="28"><rect width="420" height="28" fill="#33302B"/><text x="10" y="19" font-family="Arial" font-size="14" fill="#F4E5D4">${id}</text></svg>`);
    tiles.push(await sharp({ create: { width: 420, height: 448, channels: 3, background: "#F7F0E9" } }).composite([{ input: lab, top: 0, left: 0 }, { input: buf, top: 28, left: 0 }]).png().toBuffer());
  }
  const cols = 4, rows = Math.ceil(ids.length / cols);
  await sharp({ create: { width: cols * 430, height: rows * 458, channels: 3, background: "#ffffff" } })
    .composite(tiles.map((input, i) => ({ input, left: (i % cols) * 430, top: Math.floor(i / cols) * 458 })))
    .png().toFile("reports/plans/contact-sheet.png");
  console.log("contact sheet written");
})();
'
# Raster thumbnails for cards (the SVG stays for the zoomable viewer only).
node -e '
const sharp = require("sharp");
(async () => {
  for (const id of ["S1","S2","A1","A2","A3","A4","B1","B2","P1","P2","P3"]) {
    await sharp(`public/plans/${id}.svg`, { density: 160 }).resize({ width: 640, height: 640, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9, palette: true }).toFile(`public/plans/${id}-thumb.png`);
  }
  console.log("thumbnails written");
})();
'
