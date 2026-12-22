export const HERO_PHOTO_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-12-22_at_21.16.46_34d71d5e.jpeg';

export interface FaceSpritePack {
  ready: boolean;
  headCanvas: HTMLCanvasElement;
  hurtCanvas: HTMLCanvasElement;
  avatarDataUrl: string;
}

/**
 * Crops the attached portrait around the face and hair using an organic
 * Bezier silhouette so the kitchen background is cleanly removed while
 * keeping the user's real face sharp, warm, and unmistakably recognizable.
 */
function buildCutoutCanvas(
  img: HTMLImageElement,
  outW: number,
  outH: number,
  hurtTint: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const natW = img.naturalWidth || 972;
  const natH = img.naturalHeight || 1296;

  // Carefully measured tight portrait crop matching natural 0.72 aspect ratio
  const sx = natW * 0.235;
  const sy = natH * 0.194;
  const sw = natW * 0.530;
  const sh = natH * 0.550;

  const pad = Math.round(outW * 0.04);
  const iw = outW - pad * 2;
  const ih = outH - pad * 2;

  ctx.save();
  traceHeadSilhouette(ctx, pad, pad, iw, ih);
  ctx.clip();

  // Gentle clarity & warmth boost so the photo stands out brightly against blue sky
  ctx.filter = hurtTint
    ? 'contrast(1.12) brightness(1.12) saturate(0.75) sepia(0.35)'
    : 'contrast(1.09) brightness(1.05) saturate(1.08)';

  ctx.drawImage(img, sx, sy, sw, sh, pad, pad, iw, ih);
  ctx.filter = 'none';

  // Soft warm rim illumination along cheeks & forehead for polished 2D integration
  const rimGrad = ctx.createRadialGradient(
    pad + iw * 0.5,
    pad + ih * 0.42,
    iw * 0.26,
    pad + iw * 0.5,
    pad + ih * 0.48,
    iw * 0.62
  );
  rimGrad.addColorStop(0, 'rgba(255,255,255,0)');
  rimGrad.addColorStop(0.78, 'rgba(255,244,225,0.0)');
  rimGrad.addColorStop(1, hurtTint ? 'rgba(220,38,38,0.34)' : 'rgba(62,24,18,0.18)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, outW, outH);

  // Subtle soft vignette at very bottom chin line to sit cleanly on the hoodie collar
  const neckShade = ctx.createLinearGradient(0, pad + ih * 0.84, 0, pad + ih);
  neckShade.addColorStop(0, 'rgba(50,15,20,0)');
  neckShade.addColorStop(1, 'rgba(50,15,20,0.22)');
  ctx.fillStyle = neckShade;
  ctx.fillRect(0, pad + ih * 0.8, outW, ih * 0.22);

  ctx.restore();

  // Crisp subtle contour outline around the head cutout
  ctx.save();
  traceHeadSilhouette(ctx, pad, pad, iw, ih);
  ctx.lineWidth = Math.max(3, outW * 0.022);
  ctx.strokeStyle = hurtTint ? '#dc2626' : '#3a1f16';
  ctx.stroke();

  // Fine bright inner highlight for figure-ground pop
  traceHeadSilhouette(ctx, pad + 1.5, pad + 1.5, iw - 3, ih - 3);
  ctx.lineWidth = Math.max(1.2, outW * 0.009);
  ctx.strokeStyle = 'rgba(255,250,240,0.35)';
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function traceHeadSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  ctx.beginPath();
  // Start at hair crown top center
  ctx.moveTo(cx, y + h * 0.03);
  // Right hair crown down to temple
  ctx.bezierCurveTo(
    x + w * 0.78,
    y + h * 0.03,
    x + w * 0.94,
    y + h * 0.16,
    x + w * 0.95,
    y + h * 0.36
  );
  // Right temple / ear / cheekbone
  ctx.bezierCurveTo(
    x + w * 0.97,
    y + h * 0.56,
    x + w * 0.93,
    y + h * 0.77,
    x + w * 0.78,
    y + h * 0.89
  );
  // Right jawline down to chin
  ctx.bezierCurveTo(
    x + w * 0.68,
    y + h * 0.97,
    x + w * 0.58,
    y + h * 0.985,
    cx,
    y + h * 0.985
  );
  // Left jawline up from chin
  ctx.bezierCurveTo(
    x + w * 0.42,
    y + h * 0.985,
    x + w * 0.32,
    y + h * 0.97,
    x + w * 0.22,
    y + h * 0.89
  );
  // Left cheek / ear / temple
  ctx.bezierCurveTo(
    x + w * 0.07,
    y + h * 0.77,
    x + w * 0.03,
    y + h * 0.56,
    x + w * 0.05,
    y + h * 0.36
  );
  // Left hair crown back to top center
  ctx.bezierCurveTo(
    x + w * 0.06,
    y + h * 0.16,
    x + w * 0.22,
    y + h * 0.03,
    cx,
    y + h * 0.03
  );
  ctx.closePath();
}

function buildFallbackCanvas(outW: number, outH: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = outW / 2;
  const cy = outH / 2;
  ctx.fillStyle = '#f1c2a5';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, outW * 0.4, outH * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#3a1f16';
  ctx.stroke();

  // Simple hair arc
  ctx.fillStyle = '#4a3529';
  ctx.beginPath();
  ctx.ellipse(cx, cy - outH * 0.24, outW * 0.38, outH * 0.2, 0, Math.PI, 0);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#2d1a14';
  ctx.beginPath();
  ctx.arc(cx - outW * 0.13, cy - outH * 0.02, outW * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + outW * 0.13, cy - outH * 0.02, outW * 0.045, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

export function loadHeroFaceSprites(
  onReady: (pack: FaceSpritePack) => void
): FaceSpritePack {
  const fallback = buildFallbackCanvas(168, 224);
  const pack: FaceSpritePack = {
    ready: false,
    headCanvas: fallback,
    hurtCanvas: fallback,
    avatarDataUrl: '',
  };

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    pack.headCanvas = buildCutoutCanvas(img, 232, 320, false);
    pack.hurtCanvas = buildCutoutCanvas(img, 232, 320, true);
    try {
      pack.avatarDataUrl = pack.headCanvas.toDataURL('image/png');
    } catch {
      pack.avatarDataUrl = HERO_PHOTO_PATH;
    }
    pack.ready = true;
    onReady(pack);
  };
  img.onerror = () => {
    pack.ready = false;
  };
  img.src = HERO_PHOTO_PATH;

  return pack;
}

/**
 * Draws an optional perched hero cap that sits slightly high above the hair crown
 * so the face, eyebrows, and eyes remain fully unobstructed.
 */
export function drawHeroCap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isFire: boolean
): void {
  const main = isFire ? '#f8fafc' : '#9f1239';
  const bright = isFire ? '#e2e8f0' : '#be123c';
  const dark = isFire ? '#94a3b8' : '#700a28';
  const badgeColor = isFire ? '#dc2626' : '#fef3c7';

  ctx.save();
  // Position above crown
  ctx.translate(0, -h * 0.44);

  // Cap dome
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, h * 0.14);
  ctx.bezierCurveTo(-w * 0.56, -h * 0.18, -w * 0.25, -h * 0.34, w * 0.08, -h * 0.3);
  ctx.bezierCurveTo(w * 0.42, -h * 0.26, w * 0.56, -h * 0.05, w * 0.54, h * 0.14);
  ctx.closePath();
  ctx.fill();

  // Soft crown highlight
  const domeGrad = ctx.createLinearGradient(-w * 0.2, -h * 0.3, w * 0.2, h * 0.1);
  domeGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
  domeGrad.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = domeGrad;
  ctx.fill();

  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.strokeStyle = '#331117';
  ctx.stroke();

  // Cap visor pointing forward (+X)
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(w * 0.05, h * 0.06);
  ctx.quadraticCurveTo(w * 0.58, h * 0.02, w * 0.72, h * 0.14);
  ctx.quadraticCurveTo(w * 0.56, h * 0.24, w * 0.02, h * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular strip on visor
  ctx.strokeStyle = bright;
  ctx.lineWidth = Math.max(1.5, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.09);
  ctx.quadraticCurveTo(w * 0.45, h * 0.07, w * 0.62, h * 0.13);
  ctx.stroke();

  // Emblem medallion on front
  const bx = w * 0.16;
  const by = -h * 0.06;
  const br = w * 0.17;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.strokeStyle = dark;
  ctx.stroke();

  // Star emblem inside medallion
  ctx.fillStyle = isFire ? '#dc2626' : '#9f1239';
  ctx.beginPath();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? br * 0.68 : br * 0.32;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const px = bx + Math.cos(ang) * r;
    const py = by + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Rim highlight
  ctx.fillStyle = badgeColor;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(bx - br * 0.2, by - br * 0.2, br * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
