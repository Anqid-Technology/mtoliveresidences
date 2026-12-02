// Builds public/og.jpg (1200x630): the hero photo with a charcoal panel carrying the stacked reverse logo from the kit.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const photo = fileURLToPath(new URL('../src/assets/photos/exterior-hero.png', import.meta.url));
const logo = fileURLToPath(new URL('../src/assets/brand/primary-reverse.png', import.meta.url));
const W = 1200, H = 630, PANEL = 440, STROKE = 12;

const logoBuf = await sharp(logo).resize({ width: 300 }).png().toBuffer();
const { height: logoH } = await sharp(logoBuf).metadata();

const overlay = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${PANEL}" height="${H}" fill="#33302B"/>
  <rect x="${PANEL}" y="0" width="${STROKE}" height="${H}" fill="#DD6312"/>
  <text x="70" y="${H - 86}" font-family="Georgia, serif" font-size="22" fill="#F4E5D4">1001 17th St NE, Washington, DC</text>
  <text x="70" y="${H - 54}" font-family="Arial, sans-serif" font-size="14" fill="#DD6312" letter-spacing="3">31 RESIDENCES  ·  LEASING NOW</text>
</svg>`);

await sharp(photo)
  .resize(W, H, { fit: 'cover', position: 'attention' })
  .composite([
    { input: overlay },
    { input: logoBuf, left: 70, top: Math.round((H - 150) / 2 - logoH / 2) },
  ])
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile('public/og.jpg');
console.log('og.jpg written');
