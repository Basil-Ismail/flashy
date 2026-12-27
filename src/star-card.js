import { formatCompactNumber } from '../shared/cosmic-engine.js';

const CARD_W = 1200;
const CARD_H = 630;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
  const clean = String(text || '');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
}

export async function generateStarCardBlob(galaxyScene, galaxy, briefing) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas for Star Card.');
  }

  // Deep obsidian void backdrop
  ctx.fillStyle = '#05070B';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Capture live WebGL frame synchronously (avoids blank frame with preserveDrawingBuffer: false)
  // Cover-crop centered onto 1200x630 so portrait mobile & wide desktop frames never distort.
  const webglCanvas = galaxyScene.captureFrame();
  if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
    const srcW = webglCanvas.width;
    const srcH = webglCanvas.height;
    const srcAspect = srcW / srcH;
    const dstAspect = CARD_W / CARD_H;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcAspect > dstAspect) {
      sw = srcH * dstAspect;
      sx = (srcW - sw) / 2;
    } else if (srcAspect < dstAspect) {
      sh = srcW / dstAspect;
      sy = (srcH - sh) / 2;
    }
    ctx.drawImage(webglCanvas, sx, sy, sw, sh, 0, 0, CARD_W, CARD_H);
  }

  // Subtle dark cinematic vignette overlays for crisp text legibility
  const topGrad = ctx.createLinearGradient(0, 0, 0, 175);
  topGrad.addColorStop(0, 'rgba(5, 7, 11, 0.80)');
  topGrad.addColorStop(0.55, 'rgba(5, 7, 11, 0.28)');
  topGrad.addColorStop(1, 'rgba(5, 7, 11, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, CARD_W, 175);

  const bottomGrad = ctx.createLinearGradient(0, CARD_H - 290, 0, CARD_H);
  bottomGrad.addColorStop(0, 'rgba(5, 7, 11, 0)');
  bottomGrad.addColorStop(0.45, 'rgba(5, 7, 11, 0.62)');
  bottomGrad.addColorStop(1, 'rgba(5, 7, 11, 0.94)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, CARD_H - 290, CARD_W, 290);

  const sideGrad = ctx.createLinearGradient(0, 0, 560, 0);
  sideGrad.addColorStop(0, 'rgba(5, 7, 11, 0.44)');
  sideGrad.addColorStop(1, 'rgba(5, 7, 11, 0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 560, CARD_H);

  // Subtle outer rounded hairline frame
  drawRoundedRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 18);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top-left: Proton emblem orb + brand lockup
  const orbX = 64;
  const orbY = 64;
  const orbR = 16;

  // Soft outer amber halo
  const haloGrad = ctx.createRadialGradient(orbX, orbY, 2, orbX, orbY, 34);
  haloGrad.addColorStop(0, 'rgba(247, 185, 85, 0.45)');
  haloGrad.addColorStop(1, 'rgba(247, 185, 85, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Tilted orbital ring
  ctx.save();
  ctx.translate(orbX, orbY);
  ctx.rotate((-22 * Math.PI) / 180);
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 9.5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();

  // Core gradient sphere
  const orbGrad = ctx.createRadialGradient(orbX - 4, orbY - 5, 1, orbX, orbY, orbR);
  orbGrad.addColorStop(0, '#FFF5D4');
  orbGrad.addColorStop(0.46, '#F7B955');
  orbGrad.addColorStop(1, '#EE6344');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F3F5F8';
  ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('PROTON ATLAS', 96, 47);

  ctx.fillStyle = 'rgba(243, 245, 248, 0.54)';
  ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('ORBITAL CODE OBSERVATORY', 96, 72);

  // Top-right: Spectral class pill
  const spectralText = String(galaxy.star?.spectralClass || 'CLASS G // STAR SYSTEM').toUpperCase();
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  const pillW = Math.min(460, ctx.measureText(spectralText).width + 32);
  const pillH = 34;
  const pillX = CARD_W - 46 - pillW;
  const pillY = 47;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 17);
  ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(247, 185, 85, 0.52)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.fillStyle = '#F7B955';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, spectralText, pillW - 24), pillX + 16, pillY + pillH / 2 + 0.5);

  // Bottom-left identity, sector, language spectrum & flagship chips
  const leftX = 48;
  const maxLeftW = 670;
  const login = galaxy.user?.login || 'explorer';
  const displayName = galaxy.user?.name || login;
  const sectorTitle = String(briefing?.sectorTitle || 'UNCHARTED SECTOR').toUpperCase();

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F7B955';
  ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(truncateText(ctx, sectorTitle, maxLeftW), leftX, 412);

  ctx.fillStyle = '#F3F5F8';
  ctx.font = '700 42px "Space Grotesk", system-ui, sans-serif';
  const renderedName = truncateText(ctx, displayName, maxLeftW - 180);
  ctx.fillText(renderedName, leftX, 434);
  const nameWidth = ctx.measureText(renderedName).width;

  ctx.fillStyle = '#38D6E8';
  ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
  const handleText = `@${login}`;
  if (nameWidth + 18 + ctx.measureText(handleText).width <= maxLeftW) {
    ctx.fillText(handleText, leftX + nameWidth + 16, 452);
  } else {
    ctx.fillText(truncateText(ctx, handleText, maxLeftW), leftX, 480);
  }

  // Language spectrum bar
  const langs = Array.isArray(galaxy.stats?.languages) ? galaxy.stats.languages.slice(0, 5) : [];
  const barY = 502;
  const barW = 540;
  const barH = 8;

  drawRoundedRect(ctx, leftX, barY, barW, barH, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();

  if (langs.length > 0) {
    const totalShare = Math.max(1, langs.reduce((sum, l) => sum + Math.max(4, l.share || 0), 0));
    const gap = 3;
    const availW = barW - gap * Math.max(0, langs.length - 1);
    let cursorX = leftX;
    for (const lang of langs) {
      const segW = Math.max(8, (Math.max(4, lang.share || 0) / totalShare) * availW);
      drawRoundedRect(ctx, cursorX, barY, segW, barH, 4);
      ctx.fillStyle = lang.color || '#38D6E8';
      ctx.fill();
      cursorX += segW + gap;
    }

    const legend = langs.map((l) => `${l.name} ${l.share}%`).join('  ·  ');
    ctx.fillStyle = 'rgba(243, 245, 248, 0.72)';
    ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(truncateText(ctx, legend, maxLeftW), leftX, 518);
  } else {
    ctx.fillStyle = 'rgba(243, 245, 248, 0.5)';
    ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('Uncharted spectrum', leftX, 518);
  }

  // Up to 3 flagship repository badges
  const flagships = Array.isArray(galaxy.flagships) ? galaxy.flagships.slice(0, 3) : [];
  let chipX = leftX;
  const chipY = 548;
  const chipH = 30;
  ctx.textBaseline = 'middle';
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';

  for (const fp of flagships) {
    const label = truncateText(ctx, fp.name, 190);
    const chipW = ctx.measureText(label).width + 30;
    if (chipX + chipW > leftX + maxLeftW) break;

    drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = fp.archetype?.primaryColor || '#F7B955';
    ctx.beginPath();
    ctx.arc(chipX + 12, chipY + chipH / 2, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F3F5F8';
    ctx.fillText(label, chipX + 21, chipY + chipH / 2 + 0.5);
    chipX += chipW + 8;
  }

  // Bottom-right: 3 metric boxes (REPOS, STARS, WORLDS) + URL stamp
  const metrics = [
    { label: 'REPOS', value: formatCompactNumber(galaxy.stats?.totalRepos ?? 0) },
    { label: 'STARS', value: formatCompactNumber(galaxy.stats?.totalStars ?? 0) },
    { label: 'WORLDS', value: formatCompactNumber(galaxy.stats?.mappedWorlds ?? 0) },
  ];
  const boxW = 118;
  const boxH = 74;
  const boxGap = 12;
  const groupW = metrics.length * boxW + (metrics.length - 1) * boxGap;
  const groupX = CARD_W - 48 - groupW;
  const boxY = 456;

  metrics.forEach((m, idx) => {
    const x = groupX + idx * (boxW + boxGap);
    drawRoundedRect(ctx, x, boxY, boxW, boxH, 12);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#F3F5F8';
    ctx.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(m.value, x + boxW / 2, boxY + 13);

    ctx.fillStyle = 'rgba(243, 245, 248, 0.48)';
    ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(m.label, x + boxW / 2, boxY + 48);
  });

  // Footer URL badge
  const urlText = `proton-atlas.cloud.run/?user=${login}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  const urlPillW = Math.min(groupW, ctx.measureText(urlText).width + 26);
  const urlPillX = CARD_W - 48 - urlPillW;
  const urlPillY = 548;

  drawRoundedRect(ctx, urlPillX, urlPillY, urlPillW, 30, 15);
  ctx.fillStyle = 'rgba(56, 214, 232, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 214, 232, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#38D6E8';
  ctx.fillText(truncateText(ctx, urlText, urlPillW - 20), urlPillX + urlPillW / 2, urlPillY + 15.5);
  ctx.textAlign = 'left';

  const slug = String(login).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'explorer';
  const filename = `proton-atlas-${slug}.png`;

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('PNG export failed.'));
    }, 'image/png');
  });

  return { blob, filename };
}
