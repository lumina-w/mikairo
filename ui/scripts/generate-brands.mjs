import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'src/brands/source');
const output = join(root, 'src/brands/generated');
const { color } = JSON.parse(readFileSync(join(root, 'src/tokens/tokens.json'), 'utf8'));
const check = process.argv.includes('--check');
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

const png = (image) =>
  image.png({ adaptiveFiltering: false, compressionLevel: 9, palette: false }).toBuffer();

const markSvg = readFileSync(join(source, 'mark.svg'), 'utf8')
  .replace(/<metadata(?:\s[^>]*)?>[\s\S]*?<\/metadata>/g, '')
  .replace(/\s+xmlns:c2pa="[^"]*"/g, '')
  .trim();

const onPrimarySvg = markSvg.replace(
  `stroke="${color.light.action}"`,
  `stroke="${color.light['on-action']}"`,
);
if (onPrimarySvg === markSvg) {
  throw new Error('The master mark must use the action color (the brand teal).');
}

// The master's viewBox is centred on the ring, but the dot makes the mark's
// bounding box taller at the top. A plain trim would centre that box and push
// the ring below the icon's centre, so the margin is cut equally on every side.
const onPrimaryMark = await (async () => {
  const rendered = await sharp(Buffer.from(onPrimarySvg), { density: 2400 })
    .ensureAlpha()
    .png()
    .toBuffer();
  const { width: full } = await sharp(rendered).metadata();
  const { info } = await sharp(rendered)
    .trim({ background: transparent })
    .toBuffer({ resolveWithObject: true });
  const left = Math.abs(info.trimOffsetLeft);
  const top = Math.abs(info.trimOffsetTop);
  const margin = Math.min(left, top, full - left - info.width, full - top - info.height);
  return sharp(rendered)
    .extract({ left: margin, top: margin, width: full - 2 * margin, height: full - 2 * margin })
    .png()
    .toBuffer();
})();

async function placeMark(size, width, height, circular = false) {
  const mark = await sharp(onPrimaryMark)
    .resize(width, height, { fit: 'inside', kernel: 'lanczos3' })
    .png()
    .toBuffer();
  const canvas = circular
    ? sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${color.light.action}"/></svg>`,
        ),
      )
    : sharp({
        create: { width: size, height: size, channels: 4, background: color.light.action },
      });
  return png(canvas.composite([{ input: mark, gravity: 'centre' }]));
}

// The largest box within `ratio` of the icon whose size has the icon's parity,
// so the margins are whole pixels and the mark sits exactly on the centre.
function centredBox(size, ratio) {
  const box = Math.floor(size * ratio);
  return (size - box) % 2 === 0 ? box : box - 1;
}

// The browser and `any` icons are a full circle; the Apple touch and maskable
// icons stay square because iOS and the launcher apply their own mask.
function regularIcon(size) {
  const box = centredBox(size, 0.72);
  return placeMark(size, box, box, true);
}

function appleTouchIcon() {
  const size = 180;
  const box = centredBox(size, 0.75);
  return placeMark(size, box, box);
}

async function maskableIcon() {
  const size = 512;
  // The mark is square, so its diagonal fits the 80 % safe circle at 72 / √2.
  const box = centredBox(size, 0.72 / Math.SQRT2);
  return placeMark(size, box, box);
}

async function favicon() {
  const sizes = [16, 32, 48];
  const images = await Promise.all(sizes.map(regularIcon));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length + 16 * images.length;
  const entries = images.map((data, index) => {
    const size = sizes[index];
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });

  return Buffer.concat([header, ...entries, ...images]);
}

// Share cards are composed outside the generator and published as they are, once they meet the
// Open Graph card size and the weight budget of a social preview.
async function shareCard(locale) {
  const name = `social-card-${locale}.png`;
  const bytes = readFileSync(join(source, name));
  const { format, width, height } = await sharp(bytes).metadata();
  if (format !== 'png' || width !== 1200 || height !== 630 || bytes.length > 300 * 1024) {
    throw new Error(`${name} must be a PNG of 1200 × 630 px and at most 300 KB.`);
  }
  return bytes;
}

const files = {
  'apple-touch-icon.png': await appleTouchIcon(),
  'favicon.ico': await favicon(),
  'icon-192.png': await regularIcon(192),
  'icon-512.png': await regularIcon(512),
  'icon-maskable-512.png': await maskableIcon(),
  'mark.svg': Buffer.from(markSvg + '\n'),
  'social-card-en.png': await shareCard('en'),
  'social-card-es.png': await shareCard('es'),
};

if (!check) mkdirSync(output, { recursive: true });
const drift = [];
for (const [name, bytes] of Object.entries(files)) {
  const path = join(output, name);
  if (check) {
    if (!existsSync(path) || !readFileSync(path).equals(bytes)) drift.push(name);
  } else {
    writeFileSync(path, bytes);
  }
}
for (const name of readdirSync(output)) {
  if (!(name in files)) {
    if (check) drift.push(name);
    else rmSync(join(output, name));
  }
}
if (drift.length) {
  throw new Error(
    `Brand files differ from their masters: ${drift.join(', ')}. Run pnpm run brand:build.`,
  );
}
