import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const svgPath = 'src/assets/landing/illustrations/features-dashboard.svg';
const webpPath = 'src/assets/landing/illustrations/features-dashboard.webp';
const svg = fs.readFileSync(svgPath);

// Decorative max render ≈ 12rem; export 2× for retina.
const size = 400;
const webp = await sharp(svg, { density: 180 })
  .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .webp({ quality: 82, alphaQuality: 80 })
  .toBuffer();

fs.writeFileSync(webpPath, webp);
console.log({
  svgBytes: svg.length,
  webpBytes: webp.length,
  webpPath: path.resolve(webpPath),
});
