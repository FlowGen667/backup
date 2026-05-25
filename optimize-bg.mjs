import sharp from 'sharp';

await sharp('./public/bloco3-bg.jpg')
  .resize({ width: 1920, withoutEnlargement: true })
  .webp({ quality: 80, effort: 6 })
  .toFile('./public/bloco3-bg.webp');

await sharp('./public/bloco3-bg.jpg')
  .resize({ width: 1920, withoutEnlargement: true })
  .jpeg({ quality: 75, mozjpeg: true })
  .toFile('./public/bloco3-bg-opt.jpg');

console.log('Optimized.');
