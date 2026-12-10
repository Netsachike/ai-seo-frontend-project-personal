// Renders the cover image for each agency resource card into public/agency/covers.
// Run with `npm run agency:covers` after changing a source picture or the overlay.
//
// Sources live in scripts/agency-cover-sources. The website template cover is
// a screenshot of the live demo (https://rankoya-agency-page.vercel.app/),
// used as is; the others are the kit artwork, lightly restyled (see PHOTO_COVERS).
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, "public", "agency", "covers");
const W = 1200;
const H = 675;

/**
 * Covers made from the kit artwork in scripts/agency-cover-sources. The name
 * and layout on each picture stay as they are; the picture is shifted a little
 * towards Rankoya's indigo and gets the dot grid, corner glow and accent
 * stripe. Keys match `id` in agency-view.tsx.
 */
const PHOTO_COVERS = {
  businessCard: "business_card_image.jpg",
  brochure: "brochure_card_image.jpg",
  invoice: "invoice_card_image.jpg",
  proposal: "proposal_card_image.jpg",
  facebookAds: "facebook_ads_card_image.jpg",
  contract: "contract_card_image.jpg",
  telemarketingScript: "telemarketing_card_image.jpg",
};

const SOURCES = path.join(ROOT, "scripts", "agency-cover-sources");
const BRAND = "#5b47f5";
const BRAND_GLOW = "#a78bfa";

const photoOverlay = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="0.92" cy="0.05" r="0.6">
      <stop offset="0" stop-color="${BRAND_GLOW}" stop-opacity="0.35"/><stop offset="1" stop-color="${BRAND_GLOW}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.6" stop-color="#020617" stop-opacity="0"/><stop offset="1" stop-color="#020617" stop-opacity="0.28"/>
    </linearGradient>
    <linearGradient id="stripe" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${BRAND}"/><stop offset="1" stop-color="${BRAND_GLOW}"/>
    </linearGradient>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity="0.12"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect width="${W}" height="${H}" fill="url(#shade)"/>
  <circle cx="-40" cy="${H + 40}" r="240" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="2"/>
  <rect y="${H - 8}" width="${W}" height="8" fill="url(#stripe)"/>
</svg>`;

/** Screenshot covers: resized to the card size, no restyling. */
const SCREENSHOT_COVERS = {
  websiteTemplate: "website_template_screenshot.png",
};

await mkdir(OUT, { recursive: true });

for (const [id, source] of Object.entries(SCREENSHOT_COVERS)) {
  const file = path.join(OUT, `${id}.jpg`);
  await sharp(path.join(SOURCES, source))
    .resize(W, H, { fit: "cover", position: "top" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(file);
  console.log(`wrote ${path.relative(ROOT, file)}`);
}

for (const [id, source] of Object.entries(PHOTO_COVERS)) {
  const file = path.join(OUT, `${id}.jpg`);
  await sharp(path.join(SOURCES, source))
    .resize(W, H, { fit: "cover" })
    .modulate({ hue: 12, saturation: 1.05 })
    .composite([{ input: Buffer.from(photoOverlay()) }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(file);
  console.log(`wrote ${path.relative(ROOT, file)}`);
}
