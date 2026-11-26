import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const root = process.cwd();
const brandDir = path.join(root, "public", "brand");
const iconsDir = path.join(root, "public", "icons");
const appDir = path.join(root, "src", "app");

fs.mkdirSync(brandDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(appDir, { recursive: true });

const icon1024Path = path.join(brandDir, "icon-1024.png");
const markSvgPath = path.join(brandDir, "mark.svg");

async function ensureBrandAssets() {
  const markSvg = fs.readFileSync(markSvgPath, "utf8");

  if (!fs.existsSync(icon1024Path)) {
    const bgSvg = Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
        <defs>
          <radialGradient id="glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.22" />
            <stop offset="65%" stop-color="#0B1210" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="1024" height="1024" fill="#0B1210" />
        <rect width="1024" height="1024" fill="url(#glow)" />
      </svg>
    `);

    const markPng = await sharp(Buffer.from(markSvg))
      .resize(614, 614)
      .png()
      .toBuffer();

    await sharp(bgSvg)
      .composite([{ input: markPng, gravity: "center" }])
      .png()
      .toFile(icon1024Path);
    console.log("Generated public/brand/icon-1024.png from mark.svg");
  }

  // Ensure logo-dark.png and logo-light.png exist as crisp vector renders if not generated
  const logoDarkPath = path.join(brandDir, "logo-dark.png");
  const logoLightPath = path.join(brandDir, "logo-light.png");

  for (const [outPath, textColor] of [
    [logoDarkPath, "#F7F5EF"],
    [logoLightPath, "#0B1210"],
  ]) {
    if (!fs.existsSync(outPath)) {
      const markPng = await sharp(Buffer.from(markSvg))
        .resize(96, 96)
        .png()
        .toBuffer();

      const textSvg = Buffer.from(`
        <svg xmlns="http://www.w3.org/2000/svg" width="460" height="128" viewBox="0 0 460 128">
          <text x="124" y="82" font-family="Plus Jakarta Sans, Segoe UI, Arial, sans-serif" font-size="60" font-weight="600" letter-spacing="-1.5" fill="${textColor}">Kanakku</text>
        </svg>
      `);

      await sharp({
        create: {
          width: 460,
          height: 128,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      })
        .composite([
          { input: markPng, left: 12, top: 16 },
          { input: textSvg, left: 0, top: 0 },
        ])
        .png()
        .toFile(outPath);
      console.log(`Generated ${path.relative(root, outPath)}`);
    }
  }
}

async function generateAllIcons() {
  await ensureBrandAssets();
  const base = sharp(icon1024Path).removeAlpha();

  // 192x192 & 512x512
  await base.clone().resize(192, 192).png().toFile(path.join(iconsDir, "icon-192.png"));
  await base.clone().resize(512, 512).png().toFile(path.join(iconsDir, "icon-512.png"));

  // maskable-512.png (80% centered on #0B1210)
  const inner410 = await base.clone().resize(410, 410).png().toBuffer();
  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 3,
      background: "#0B1210",
    },
  })
    .composite([{ input: inner410, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "maskable-512.png"));

  // apple-touch-icon.png (180x180 opaque #0B1210)
  await base
    .clone()
    .resize(180, 180)
    .flatten({ background: "#0B1210" })
    .png()
    .toFile(path.join(root, "public", "apple-touch-icon.png"));

  // src/app/icon.png (32x32)
  await base.clone().resize(32, 32).png().toFile(path.join(appDir, "icon.png"));

  // src/app/favicon.ico (16, 32, 48)
  const [buf16, buf32, buf48] = await Promise.all([
    base.clone().resize(16, 16).png().toBuffer(),
    base.clone().resize(32, 32).png().toBuffer(),
    base.clone().resize(48, 48).png().toBuffer(),
  ]);
  const icoBuffer = await pngToIco([buf16, buf32, buf48]);
  fs.writeFileSync(path.join(appDir, "favicon.ico"), icoBuffer);

  // public/og-image.png (1200x630)
  const markSvg = fs.readFileSync(markSvgPath, "utf8");
  const ogMark = await sharp(Buffer.from(markSvg)).resize(120, 120).png().toBuffer();
  const ogSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <defs>
        <radialGradient id="og-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stop-color="#10B981" stop-opacity="0.18" />
          <stop offset="70%" stop-color="#0B1210" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="#0B1210" />
      <rect width="1200" height="630" fill="url(#og-glow)" />
      <text x="600" y="395" text-anchor="middle" font-family="Plus Jakarta Sans, Segoe UI, Arial, sans-serif" font-size="72" font-weight="600" letter-spacing="-2" fill="#F7F5EF">Kanakku</text>
      <text x="600" y="455" text-anchor="middle" font-family="Plus Jakarta Sans, Segoe UI, Arial, sans-serif" font-size="30" font-weight="400" fill="#F7F5EF" fill-opacity="0.6">Personal Money Tracker</text>
    </svg>
  `);

  await sharp(ogSvg)
    .composite([{ input: ogMark, left: 540, top: 185 }])
    .png()
    .toFile(path.join(root, "public", "og-image.png"));

  console.log("All icons and og-image generated successfully.");
}

generateAllIcons().catch((err) => {
  console.error(err);
  process.exit(1);
});
