import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const assetsDir = path.resolve('assets');
fs.mkdirSync(assetsDir, { recursive: true });

// 1024x1024 temporary forged-sword emblem icon (replace assets/icon-only.png with final art then run npm run assets:generate)
const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg" cx="50%" cy="46%" r="60%">
      <stop offset="0%" stop-color="#22172b"/>
      <stop offset="55%" stop-color="#111320"/>
      <stop offset="100%" stop-color="#0b0d14"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.55"/>
      <stop offset="55%" stop-color="#f97316" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bladeL" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="45%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="bladeR" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fb923c"/>
      <stop offset="55%" stop-color="#9a3412"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="guard" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="50%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="492" r="370" fill="url(#glow)"/>
  <circle cx="512" cy="492" r="340" fill="none" stroke="#f59e0b" stroke-opacity="0.35" stroke-width="6" stroke-dasharray="26 18"/>
  <g transform="rotate(24 512 512)">
    <polygon points="512,118 446,216 458,642 512,642" fill="url(#bladeL)"/>
    <polygon points="512,118 578,216 566,642 512,642" fill="url(#bladeR)"/>
    <line x1="512" y1="196" x2="512" y2="600" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity="0.9"/>
    <path d="M 332 612 Q 512 676 692 612 L 646 672 Q 512 706 378 672 Z" fill="url(#guard)" stroke="#0f172a" stroke-width="6"/>
    <circle cx="512" cy="656" r="34" fill="#0f172a"/>
    <circle cx="512" cy="656" r="22" fill="#fde047"/>
    <rect x="484" y="688" width="56" height="148" rx="14" fill="#27272a" stroke="#71717a" stroke-width="5"/>
    <polygon points="512,894 468,844 512,816 556,844" fill="url(#guard)" stroke="#fbbf24" stroke-width="4"/>
  </g>
</svg>
`;

const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <defs>
    <radialGradient id="sbg" cx="50%" cy="48%" r="55%">
      <stop offset="0%" stop-color="#201627"/>
      <stop offset="52%" stop-color="#10121e"/>
      <stop offset="100%" stop-color="#0b0d14"/>
    </radialGradient>
    <radialGradient id="sglow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.48"/>
      <stop offset="60%" stop-color="#ea580c" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#ea580c" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sbladeL" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="45%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="sbladeR" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fb923c"/>
      <stop offset="55%" stop-color="#9a3412"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="sguard" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="50%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
  </defs>
  <rect width="2732" height="2732" fill="url(#sbg)"/>
  <circle cx="1366" cy="1290" r="560" fill="url(#sglow)"/>
  <circle cx="1366" cy="1290" r="460" fill="none" stroke="#f59e0b" stroke-opacity="0.32" stroke-width="8" stroke-dasharray="32 22"/>
  <g transform="translate(854 778) rotate(24 512 512)">
    <polygon points="512,118 446,216 458,642 512,642" fill="url(#sbladeL)"/>
    <polygon points="512,118 578,216 566,642 512,642" fill="url(#sbladeR)"/>
    <line x1="512" y1="196" x2="512" y2="600" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity="0.9"/>
    <path d="M 332 612 Q 512 676 692 612 L 646 672 Q 512 706 378 672 Z" fill="url(#sguard)" stroke="#0f172a" stroke-width="6"/>
    <circle cx="512" cy="656" r="34" fill="#0f172a"/>
    <circle cx="512" cy="656" r="22" fill="#fde047"/>
    <rect x="484" y="688" width="56" height="148" rx="14" fill="#27272a" stroke="#71717a" stroke-width="5"/>
    <polygon points="512,894 468,844 512,816 556,844" fill="url(#sguard)" stroke="#fbbf24" stroke-width="4"/>
  </g>
</svg>
`;

await sharp(Buffer.from(iconSvg)).resize(1024, 1024).png().toFile(path.join(assetsDir, 'icon-only.png'));
await sharp(Buffer.from(splashSvg)).resize(2732, 2732).png().toFile(path.join(assetsDir, 'splash.png'));
console.log('Generated assets/icon-only.png (1024x1024) and assets/splash.png (2732x2732)');
