// Generates the PWA icons from an inline SVG.  Run: npm run icons
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const bus = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#0f766e"/>
  <g transform="translate(256 256) scale(${pad ? 0.72 : 0.9}) translate(-256 -256)">
    <rect x="120" y="100" width="272" height="280" rx="40" fill="#fff"/>
    <rect x="150" y="140" width="212" height="110" rx="14" fill="#99f6e4"/>
    <rect x="150" y="122" width="212" height="10" rx="5" fill="#0f766e"/>
    <circle cx="180" cy="315" r="22" fill="#fbbf24"/>
    <circle cx="332" cy="315" r="22" fill="#fbbf24"/>
    <rect x="150" y="380" width="56" height="44" rx="12" fill="#fff"/>
    <rect x="306" y="380" width="56" height="44" rx="12" fill="#fff"/>
  </g>
</svg>`;

await mkdir("public/icons", { recursive: true });
const jobs = [
  ["public/icons/icon-192.png", 192, false],
  ["public/icons/icon-512.png", 512, false],
  ["public/icons/maskable-512.png", 512, true],
  ["src/app/apple-icon.png", 180, true],
  ["src/app/icon.png", 64, false],
];
for (const [file, size, pad] of jobs) {
  await sharp(Buffer.from(bus(pad))).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}
