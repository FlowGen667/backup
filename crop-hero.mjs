import sharp from 'sharp';

// The figma hero is 1024x503 (downloaded). Original was 1920x943.
// Photo of man is approximately in the right 55% area, and not in bottom 25% (divisor)
const src = './figma-hero-hires.png';
const out = './public/hero-person.webp';
const outJpg = './public/hero-person.jpg';

const meta = await sharp(src).metadata();
console.log('source size:', meta.width, 'x', meta.height);

// Crop: right ~50% of width, top 79% of height (skip divisor at bottom)
// Figma file: 1920w, photo starts ~960px, divisor is bottom ~111px (746/943 = 79%)
const cropX = Math.floor(meta.width * 0.55);
const cropY = 0;
const cropW = meta.width - cropX;
const cropH = Math.floor(meta.height * 0.79);

console.log(`crop: ${cropX},${cropY} ${cropW}x${cropH}`);

await sharp(src)
  .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
  .resize({ width: 1200, withoutEnlargement: false })
  .webp({ quality: 85, effort: 6 })
  .toFile(out);

await sharp(src)
  .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
  .resize({ width: 1200, withoutEnlargement: false })
  .jpeg({ quality: 80, mozjpeg: true })
  .toFile(outJpg);

console.log('Cropped images saved.');
