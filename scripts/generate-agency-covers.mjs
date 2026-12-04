// Renders the cover image for each agency resource card into public/agency/covers.
// Run with `npm run agency:covers` after changing a design below.
//
// Each cover is a picture of what the file holds (a report, a deck, a script…)
// on its category colour, with no words in it: the card prints the title in
// the reader's language, so the image works in every locale.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, "public", "agency", "covers");
const W = 1200;
const H = 675;

/** Category palettes: background gradient, the accent used inside the mockup, and its soft tint. */
const PALETTES = {
  reports: { from: "#1e40af", to: "#2563eb", glow: "#60a5fa", accent: "#2563eb", tint: "#e6eeff" },
  sales: { from: "#3b2bc4", to: "#5b47f5", glow: "#a78bfa", accent: "#5b47f5", tint: "#ece9ff" },
  delivery: { from: "#0f5c2c", to: "#15803d", glow: "#4ade80", accent: "#15803d", tint: "#e8f7ee" },
  legal: { from: "#7c3a06", to: "#b45309", glow: "#fbbf24", accent: "#b45309", tint: "#fdf3e3" },
};

const INK = "#0f172a";
const LINE = "#e2e8f0";
const MUTED = "#cbd5e1";

const bar = (x, y, w, h = 10, fill = MUTED, r = h / 2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const paper = (x, y, w, h, r = 18) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#ffffff" filter="url(#shadow)"/>`;
const check = (cx, cy, r, fill) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>` +
  `<path d="M${cx - r * 0.42} ${cy} l${r * 0.3} ${r * 0.3} l${r * 0.55} ${-r * 0.6}" stroke="#fff" stroke-width="${r * 0.28}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

/** One drawing per resource. `p` is the category palette. */
const MOCKUPS = {
  websiteTemplate: (p) => `
    ${paper(250, 120, 700, 460)}
    <rect x="250" y="120" width="700" height="52" rx="18" fill="#f1f5f9"/>
    <rect x="250" y="150" width="700" height="22" fill="#f1f5f9"/>
    <circle cx="282" cy="146" r="7" fill="#f87171"/><circle cx="306" cy="146" r="7" fill="#fbbf24"/><circle cx="330" cy="146" r="7" fill="#4ade80"/>
    ${bar(380, 136, 300, 20, "#ffffff", 10)}
    ${bar(290, 220, 280, 22, INK, 6)}
    ${bar(290, 254, 230, 22, INK, 6)}
    ${bar(290, 300, 260, 10)}${bar(290, 320, 220, 10)}
    ${bar(290, 356, 130, 40, p.accent, 20)}${bar(432, 356, 100, 40, p.tint, 20)}
    <rect x="610" y="206" width="300" height="200" rx="14" fill="${p.tint}"/>
    <path d="M630 380 L700 320 L750 350 L830 270 L890 300 L890 390 L630 390 Z" fill="${p.accent}" opacity="0.35"/>
    <circle cx="840" cy="246" r="18" fill="${p.accent}" opacity="0.5"/>
    ${[0, 1, 2]
      .map(
        (i) => `<rect x="${290 + i * 210}" y="438" width="190" height="110" rx="12" fill="#f8fafc" stroke="${LINE}" stroke-width="2"/>
        <rect x="${306 + i * 210}" y="454" width="30" height="30" rx="8" fill="${p.tint}"/>
        ${bar(306 + i * 210, 498, 120, 9)}${bar(306 + i * 210, 516, 90, 9)}`,
      )
      .join("")}`,

  reportTemplate: (p) => `
    ${paper(300, 90, 600, 520)}
    ${bar(340, 130, 160, 18, INK, 5)}${bar(780, 128, 80, 22, p.tint, 11)}
    ${[0, 1, 2]
      .map(
        (i) => `<rect x="${340 + i * 178}" y="180" width="164" height="92" rx="12" fill="#f8fafc" stroke="${LINE}" stroke-width="2"/>
        ${bar(358 + i * 178, 200, 70, 8)}${bar(358 + i * 178, 222, 90, 22, INK, 5)}${bar(358 + i * 178, 254, 44, 8, p.accent)}`,
      )
      .join("")}
    <rect x="340" y="296" width="520" height="270" rx="12" fill="#f8fafc" stroke="${LINE}" stroke-width="2"/>
    ${[0, 1, 2, 3].map((i) => `<line x1="364" x2="836" y1="${340 + i * 52}" y2="${340 + i * 52}" stroke="${LINE}" stroke-width="2"/>`).join("")}
    <path d="M364 520 L430 490 L496 500 L562 440 L628 452 L694 392 L760 380 L836 330 L836 536 L364 536 Z" fill="${p.accent}" opacity="0.14"/>
    <path d="M364 520 L430 490 L496 500 L562 440 L628 452 L694 392 L760 380 L836 330" stroke="${p.accent}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="836" cy="330" r="9" fill="#fff" stroke="${p.accent}" stroke-width="5"/>`,

  auditDeck: (p) => `
    <g transform="rotate(-5 600 340)" opacity="0.6">${paper(270, 150, 640, 360)}</g>
    ${paper(290, 140, 640, 360)}
    ${bar(340, 200, 230, 26, INK, 6)}${bar(340, 240, 180, 26, INK, 6)}
    ${bar(340, 296, 240, 10)}${bar(340, 316, 210, 10)}${bar(340, 336, 170, 10)}
    ${[0, 1, 2].map((i) => `${check(352, 390 + i * 32, 10, p.accent)}${bar(374, 385 + i * 32, 150 - i * 20, 10)}`).join("")}
    <circle cx="770" cy="320" r="96" fill="none" stroke="${p.tint}" stroke-width="26"/>
    <circle cx="770" cy="320" r="96" fill="none" stroke="${p.accent}" stroke-width="26" stroke-linecap="round"
      stroke-dasharray="${(2 * Math.PI * 96 * 0.78).toFixed(1)} 999" transform="rotate(-90 770 320)"/>
    ${bar(726, 302, 88, 36, INK, 8)}
    ${paper(620, 460, 300, 100, 16)}
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${644 + i * 50}" y="${540 - [30, 46, 38, 60, 70][i]}" width="30" height="${[30, 46, 38, 60, 70][i]}" rx="6" fill="${i === 4 ? p.accent : p.tint}"/>`).join("")}`,

  proposal: (p) => `
    <g transform="rotate(-8 520 360)">${paper(330, 110, 380, 490)}
      ${bar(364, 150, 150, 16, INK, 5)}
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => bar(364, 196 + i * 30, [120, 130, 110, 125, 95, 130, 115, 100, 125][i], 9)).join("")}
    </g>
    <g transform="rotate(6 700 360)">${paper(500, 100, 380, 490)}
      <rect x="500" y="100" width="380" height="150" rx="18" fill="${p.accent}"/>
      <rect x="500" y="200" width="380" height="50" fill="${p.accent}"/>
      ${bar(536, 146, 200, 22, "#ffffff", 6)}${bar(536, 180, 140, 12, "#ffffff80")}
      ${bar(536, 286, 270, 10)}${bar(536, 306, 240, 10)}${bar(536, 326, 200, 10)}
      <line x1="560" x2="560" y1="380" y2="540" stroke="${LINE}" stroke-width="4"/>
      ${[0, 1, 2]
        .map(
          (i) => `<circle cx="560" cy="${386 + i * 74}" r="13" fill="${i === 0 ? p.accent : "#fff"}" stroke="${p.accent}" stroke-width="4"/>
          ${bar(588, 378 + i * 74, 150, 12, INK, 4)}${bar(588, 398 + i * 74, 110, 9)}`,
        )
        .join("")}
    </g>`,

  pricingSheet: (p) => {
    const col = (x, y, h, featured) => `
      ${paper(x, y, 220, h)}
      ${featured ? `<rect x="${x}" y="${y}" width="220" height="64" rx="18" fill="${p.accent}"/><rect x="${x}" y="${y + 40}" width="220" height="24" fill="${p.accent}"/>` : ""}
      ${bar(x + 28, y + 26, 90, 12, featured ? "#ffffff" : INK, 4)}
      ${bar(x + 28, y + 92, 110, 34, INK, 8)}${bar(x + 146, y + 112, 40, 10)}
      ${[0, 1, 2, 3].map((i) => `${check(x + 38, y + 170 + i * 40, 10, featured ? p.accent : MUTED)}${bar(x + 60, y + 165 + i * 40, 120 - (i % 2) * 30, 10)}`).join("")}
      ${bar(x + 28, y + h - 64, 164, 40, featured ? p.accent : p.tint, 20)}`;
    return `${col(250, 170, 410, false)}${col(722, 170, 410, false)}${col(486, 120, 470, true)}`;
  },

  outreach: (p) => `
    <line x1="300" x2="300" y1="190" y2="490" stroke="#ffffff55" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
    ${[0, 1, 2]
      .map(
        (i) => `<circle cx="300" cy="${190 + i * 150}" r="26" fill="${i === 0 ? "#fff" : "#ffffff30"}"/>
        <path d="M${287} ${183 + i * 150} h26 v16 h-26 z M287 ${183 + i * 150} l13 10 l13 -10" stroke="${i === 0 ? p.accent : "#fff"}" stroke-width="3" fill="none" stroke-linejoin="round"/>`,
      )
      .join("")}
    ${paper(380, 110, 540, 460)}
    ${bar(420, 150, 64, 64, p.tint, 32)}
    ${bar(504, 160, 180, 14, INK, 4)}${bar(504, 186, 120, 10)}
    <line x1="420" x2="880" y1="244" y2="244" stroke="${LINE}" stroke-width="2"/>
    ${bar(420, 274, 300, 18, INK, 5)}
    ${[0, 1, 2, 3, 4].map((i) => bar(420, 318 + i * 26, [440, 410, 380, 430, 260][i], 10)).join("")}
    ${bar(420, 470, 150, 44, p.accent, 22)}
    ${paper(700, 470, 250, 70, 35)}
    ${check(740, 505, 16, "#16a34a")}${bar(768, 494, 140, 10, INK, 4)}${bar(768, 512, 90, 8)}`,

  discoveryScript: (p) => `
    ${paper(250, 150, 330, 380)}
    <circle cx="415" cy="250" r="56" fill="${p.tint}"/>
    <path d="M395 228 c0 30 20 50 44 50 l8 -14 l-16 -10 l-8 8 c-8 -4 -14 -10 -18 -18 l8 -8 l-10 -16 z" fill="${p.accent}"/>
    ${bar(345, 326, 140, 14, INK, 4)}${bar(370, 350, 90, 10)}
    ${[16, 34, 22, 48, 30, 56, 26, 42, 18, 36, 24, 14].map((h, i) => `<rect x="${296 + i * 21}" y="${430 - h / 2}" width="10" height="${h}" rx="5" fill="${p.accent}" opacity="${0.4 + (i % 3) * 0.2}"/>`).join("")}
    ${bar(300, 472, 230, 36, "#fee2e2", 18)}<rect x="395" y="480" width="40" height="20" rx="10" fill="#ef4444"/>
    ${paper(620, 130, 330, 110, 22)}${bar(650, 162, 250, 12, INK, 4)}${bar(650, 186, 200, 10)}${bar(650, 206, 150, 10)}
    ${paper(660, 270, 290, 96, 22)}<rect x="660" y="270" width="290" height="96" rx="22" fill="${p.accent}"/>
    ${bar(690, 298, 210, 12, "#ffffff", 4)}${bar(690, 322, 160, 10, "#ffffff90")}
    ${paper(620, 396, 330, 130, 22)}${bar(650, 428, 240, 12, INK, 4)}${bar(650, 452, 260, 10)}${bar(650, 472, 210, 10)}${bar(650, 492, 120, 10)}`,

  onboarding: (p) => `
    ${paper(330, 90, 540, 500)}
    ${bar(372, 132, 200, 22, INK, 6)}${bar(372, 168, 150, 10)}
    ${bar(372, 200, 456, 12, p.tint, 6)}${bar(372, 200, 274, 12, p.accent, 6)}
    ${[0, 1, 2, 3, 4]
      .map((i) => {
        const done = i < 3;
        const y = 250 + i * 64;
        return `<rect x="372" y="${y}" width="456" height="50" rx="12" fill="${done ? "#f8fafc" : "#fff"}" stroke="${LINE}" stroke-width="2"/>
        ${done ? check(400, y + 25, 13, p.accent) : `<circle cx="400" cy="${y + 25}" r="12" fill="none" stroke="${MUTED}" stroke-width="3"/>`}
        ${bar(428, y + 19, [210, 170, 240, 190, 150][i], 12, done ? MUTED : INK, 4)}
        ${bar(760, y + 17, 48, 16, done ? p.tint : "#f1f5f9", 8)}`;
      })
      .join("")}`,

  contentBrief: (p) => `
    ${paper(300, 100, 460, 490)}
    ${bar(340, 140, 70, 22, p.tint, 11)}
    ${bar(340, 182, 300, 24, INK, 6)}${bar(340, 216, 220, 24, INK, 6)}
    ${[
      [0, 260, 200, true],
      [1, 296, 240, false],
      [1, 326, 180, false],
      [0, 368, 230, true],
      [1, 404, 210, false],
      [1, 434, 250, false],
      [0, 476, 180, true],
      [1, 512, 220, false],
    ]
      .map(
        ([lvl, y, w, head]) =>
          `<rect x="${340 + lvl * 30}" y="${y}" width="6" height="${head ? 16 : 12}" rx="3" fill="${head ? p.accent : MUTED}"/>
          ${bar(356 + lvl * 30, y + (head ? 0 : 1), w, head ? 16 : 10, head ? INK : MUTED, 4)}`,
      )
      .join("")}
    ${paper(700, 170, 220, 300, 18)}
    ${bar(726, 198, 110, 12, INK, 4)}
    ${[
      [726, 232, 76],
      [810, 232, 84],
      [726, 274, 104],
      [726, 316, 66],
      [800, 316, 94],
      [726, 358, 90],
    ]
      .map(([x, y, w], i) => bar(x, y, w, 30, i % 2 ? p.tint : `${p.accent}22`, 15))
      .join("")}
    ${bar(726, 418, 168, 30, p.accent, 15)}`,

  contract: (p) => `
    <g transform="rotate(-4 600 340)" opacity="0.55">${paper(360, 110, 460, 500)}</g>
    ${paper(370, 90, 460, 510)}
    ${bar(410, 134, 220, 22, INK, 6)}${bar(410, 168, 140, 10)}
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => bar(410, 212 + i * 28, [380, 360, 370, 300, 380, 340, 210][i], 10)).join("")}
    <line x1="410" x2="640" y1="530" y2="530" stroke="${INK}" stroke-width="3"/>
    <path d="M420 516 c18 -40 30 -40 26 -6 c-3 22 18 -30 34 -24 c12 4 -6 30 8 28 c14 -2 22 -26 40 -22 c12 3 6 18 26 14 c16 -3 26 -16 44 -12"
      stroke="${p.accent}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="742" cy="500" r="56" fill="${p.accent}"/>
    <circle cx="742" cy="500" r="44" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="4 7"/>
    ${check(742, 500, 22, "#ffffff22")}
    <path d="M728 500 l10 10 l20 -20" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
};

/** Which palette each cover uses; matches `category` in agency-view.tsx. */
const COVERS = {
  websiteTemplate: "sales",
  reportTemplate: "reports",
  auditDeck: "reports",
  proposal: "sales",
  pricingSheet: "sales",
  outreach: "sales",
  discoveryScript: "sales",
  onboarding: "delivery",
  contentBrief: "delivery",
  contract: "legal",
};

function cover(id, p) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="${p.from}"/><stop offset="1" stop-color="${p.to}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.1" r="0.7">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity="0.13"/>
    </pattern>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#020617" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <circle cx="${W - 40}" cy="${H + 60}" r="260" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="2"/>
  <circle cx="${W - 40}" cy="${H + 60}" r="360" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="2"/>
  <circle cx="-40" cy="-60" r="220" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="2"/>
  ${MOCKUPS[id](p)}
</svg>`;
}

await mkdir(OUT, { recursive: true });
for (const [id, category] of Object.entries(COVERS)) {
  const file = path.join(OUT, `${id}.jpg`);
  await sharp(Buffer.from(cover(id, PALETTES[category])))
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(file);
  console.log(`wrote ${path.relative(ROOT, file)}`);
}
