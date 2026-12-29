import sharp from "sharp";
import fs from "node:fs/promises";

const svg = await fs.readFile("app/icon.svg", "utf8");
const buf = Buffer.from(svg);

for (const size of [192, 512]) {
  await sharp(buf)
    .resize(size, size)
    .png()
    .toFile(`public/icon-${size}.png`);
}
console.log("Icons generated");