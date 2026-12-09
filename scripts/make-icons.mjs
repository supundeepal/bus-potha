// Generates the PWA icons from an inline SVG.  Run: npm run icons
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const bus = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#1e3a8a"/>
  <g transform="translate(256 256) scale(${pad ? 0.72 : 0.9}) translate(-256 -256)">
    <rect x="120" y="100" width="272" height="280" rx="48" fill="#facc15"/>
    <rect x="150" y="150" width="212" height="110" rx="20" fill="#dbeafe"/>
    <rect x="150" y="122" width="212" height="12" rx="6" fill="#a16207"/>
    <circle cx="182" cy="320" r="22" fill="#1e3a8a"/>
    <circle cx="330" cy="320" r="22" fill="#1e3a8a"/>
    <rect x="148" y="380" width="60" height="44" rx="14" fill="#facc15"/>
    <rect x="304" y="380" width="60" height="44" rx="14" fill="#facc15"/>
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
