// Builds public/og.jpg (1200x630) and public/apple-touch-icon.png from the hero photo with the frame motif.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('../src/assets/photos/exterior-hero.png', import.meta.url));
const W = 1200, H = 630, S = 14, O = 36;
const frame = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${O}" y="${O}" width="${W - 2 * O}" height="${H - 2 * O}" fill="none" stroke="#F26A1B" stroke-width="${S}"/>
  <rect x="${O + S}" y="${H - O - S - 150}" width="520" height="150" fill="#161414" opacity="0.92"/>
  <text x="${O + S + 36}" y="${H - O - S - 92}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="54" fill="#F7F6F3">LIFE, FRAMED.</text>
  <text x="${O + S + 36}" y="${H - O - S - 44}" font-family="Consolas, monospace" font-size="20" fill="#FF8A47" letter-spacing="3">MT OLIVE RESIDENCES  ·  WASHINGTON, DC</text>
</svg>`);
await sharp(src).resize(W, H, { fit: 'cover', position: 'attention' }).composite([{ input: frame }]).jpeg({ quality: 82, mozjpeg: true }).toFile('public/og.jpg');
const icon = Buffer.from(`<svg width="180" height="180" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="180" fill="#161414"/><path d="M40 28v124h100" fill="none" stroke="#F26A1B" stroke-width="22"/><rect x="74" y="28" width="66" height="66" fill="#F7F6F3"/></svg>`);
await sharp(icon).png().toFile('public/apple-touch-icon.png');
console.log('og.jpg and apple-touch-icon.png written');
