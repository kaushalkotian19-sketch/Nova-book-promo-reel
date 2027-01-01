import {
  NOVABOOK_PLANS,
  STANDALONE_COUNTER_MONTHLY,
  StudioFormat,
  StudioPreset,
  VERTICAL_PACKS,
  VerticalPack,
  VerticalPackId,
  formatINR,
} from '../data/promoConfig';
import { drawQrCardOnCanvas, drawRoundRect } from './qrCanvas';

const SANS = '"Plus Jakarta Sans", "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

export interface PromoPalette {
  bg: string;
  surface: string;
  surfaceHi: string;
  ink: string;
  inkSoft: string;
  muted: string;
  accent: string;
  accentText: string;
  okText: string;
  err: string;
  divider: string;
  border: string;
  shadowColor: string;
}

export const PALETTE_LIGHT: PromoPalette = {
  bg: '#E6ECF2',
  surface: '#EEF2F6',
  surfaceHi: '#F5F8FB',
  ink: '#181D27',
  inkSoft: '#3D4759',
  muted: '#64748B',
  accent: '#FF5A1F',
  accentText: '#C43E0E',
  okText: '#047857',
  err: '#DC2626',
  divider: 'rgba(148, 163, 184, 0.28)',
  border: 'rgba(255, 255, 255, 0.78)',
  shadowColor: 'rgba(148, 163, 184, 0.34)',
};

export const PALETTE_DARK: PromoPalette = {
  bg: '#0B0E14',
  surface: '#141923',
  surfaceHi: '#1C2332',
  ink: '#F2F4F8',
  inkSoft: '#C6CDD9',
  muted: '#9AA3B5',
  accent: '#FF5A1F',
  accentText: '#FF8C61',
  okText: '#6EE7B7',
  err: '#F87171',
  divider: 'rgba(255, 255, 255, 0.09)',
  border: 'rgba(255, 255, 255, 0.09)',
  shadowColor: 'rgba(0, 0, 0, 0.46)',
};

export const PHONE_W = 310;
export const PHONE_H = 640;
export const SCREEN_W = 286;
export const SCREEN_H = 616;
export const CHASSIS_PAD = 70; // margin around chassis for pre-rendered soft shadow bitmap

export interface PromoBitmapCache {
  format: StudioFormat;
  preset: StudioPreset;
  packId: VerticalPackId;
  canvasWidth: number;
  canvasHeight: number;
  stageW: number;
  stageH: number;
  pixelScale: number;

  // Full-frame studio backdrops (cross-faded via globalAlpha)
  porcelainBg: HTMLCanvasElement;
  obsidianBg: HTMLCanvasElement;
  coronaWash: HTMLCanvasElement;

  // Pre-rendered soft shadow + glow bitmaps (zero per-frame shadowBlur!)
  chassisLight: HTMLCanvasElement; // (PHONE_W + CHASSIS_PAD*2) x (PHONE_H + CHASSIS_PAD*2)
  chassisDark: HTMLCanvasElement;
  pushCardShadow: HTMLCanvasElement; // 420 x 140
  endCard916Shadow: HTMLCanvasElement; // 470 x 340
  endCtaShadow: HTMLCanvasElement; // 330 x 96
  eclipseGlowHalo: HTMLCanvasElement; // 110 x 110
  qrFloatShadow: HTMLCanvasElement; // 160 x 176
  confirmCardShadow: HTMLCanvasElement; // 300 x 310

  // Pre-rendered pure #FFFFFF-backed QR bitmaps (crisp in light & dark mode!)
  qrBookingPass: HTMLCanvasElement;
  qrPosBase: HTMLCanvasElement;
  qrPosWithAddon: HTMLCanvasElement;
  qrPosFloatBase: HTMLCanvasElement;
  qrPosFloatAddon: HTMLCanvasElement;
  qrSyncConfirmed: HTMLCanvasElement;
  qrSyncVoided: HTMLCanvasElement;

  // Pre-rendered static UI screen bases
  screenBookBase: HTMLCanvasElement;
  screenPosBase: HTMLCanvasElement;
  screenPlansMonthlyLight: HTMLCanvasElement;
  screenPlansOneTimeLight: HTMLCanvasElement;
  screenPlansMonthlyDark: HTMLCanvasElement;
  screenPlansOneTimeDark: HTMLCanvasElement;
  screenSyncBase: HTMLCanvasElement;

  // Pre-rendered Slot Locked Live popup card body (without confetti)
  popupConfirmLight: HTMLCanvasElement;

  // Pre-rendered Dynamic Island + status bar + home gesture pill overlays
  statusBarLight: HTMLCanvasElement;
  statusBarDark: HTMLCanvasElement;

  // Pre-measured text metrics (avoids per-frame measureText churn)
  hookStrikeWidth916: number;
  hookStrikeWidth169: number;
  endSysWidth169: number;
  planOneTimeWidth: Record<string, number>;
  planMonthlyWidth: Record<string, number>;

  // Pre-formatted currency strings (avoids per-frame toLocaleString('en-IN') churn)
  bookingTotalStr: string;
  upiCollectedBaseStr: string;
  upiCollectedAddonStr: string;
  posTotalBaseStr: string;
  posTotalAddonStr: string;
  posSubBaseStr: string;
  posSubAddonStr: string;
  addonPriceStrs: string[];
  addonSelectedLabels: string[];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawCeramicBoxCached(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  pal: PromoPalette,
  outlineColor?: string,
  outlineWidth = 1.2
) {
  ctx.save();
  ctx.shadowColor = pal.shadowColor;
  ctx.shadowBlur = 9;
  ctx.shadowOffsetX = 2.5;
  ctx.shadowOffsetY = 3.5;
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = outlineColor || pal.border;
  ctx.lineWidth = outlineColor ? outlineWidth : 0.7;
  ctx.stroke();
  ctx.restore();
}

export function drawNovaBookMarkCached(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  withShadow = false
) {
  const r = size * 0.32;
  ctx.save();
  if (withShadow) {
    ctx.shadowColor = 'rgba(255, 90, 31, 0.38)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
  }
  drawRoundRect(ctx, x, y, size, size, r);
  ctx.fillStyle = '#FF5A1F';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#EEF2F6';
  ctx.fill();
}

function drawStaticHeader(
  ctx: CanvasRenderingContext2D,
  title: string,
  pal: PromoPalette
) {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, SCREEN_W, 74);
  drawNovaBookMarkCached(ctx, 14, 41, 20, true);
  ctx.fillStyle = pal.ink;
  ctx.font = `800 12.5px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 41, 51.5);

  ctx.strokeStyle = pal.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 73.5);
  ctx.lineTo(SCREEN_W, 73.5);
  ctx.stroke();
}

function drawStaticDock(
  ctx: CanvasRenderingContext2D,
  active: 'store' | 'book' | 'passes' | 'pos',
  pal: PromoPalette
) {
  const dockX = 10;
  const dockY = 562;
  const dockW = 266;
  const dockH = 38;
  drawCeramicBoxCached(ctx, dockX, dockY, dockW, dockH, 14, pal.surface, pal);

  const tabs: Array<{ id: typeof active; label: string }> = [
    { id: 'store', label: 'Plans' },
    { id: 'book', label: 'Book' },
    { id: 'passes', label: 'Passes' },
    { id: 'pos', label: 'Counter' },
  ];
  const tw = (dockW - 8) / 4;
  tabs.forEach((tab, idx) => {
    const tx = dockX + 4 + idx * tw;
    const isAct = tab.id === active;
    if (isAct) {
      drawRoundRect(ctx, tx, dockY + 4, tw, dockH - 8, 10);
      ctx.fillStyle = pal.surfaceHi;
      ctx.fill();
    }
    ctx.fillStyle = isAct ? '#FF5A1F' : pal.muted;
    ctx.font = `700 8.5px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tab.label, tx + tw / 2, dockY + dockH / 2 + 0.5);
  });
}

function renderChassisCanvas(dark: boolean, scale: number): HTMLCanvasElement {
  const pad = CHASSIS_PAD;
  const [c, ctx] = makeCanvas((PHONE_W + pad * 2) * scale, (PHONE_H + pad * 2) * scale);
  ctx.scale(scale, scale);
  ctx.translate(pad, pad);

  // Pre-rendered soft ground shadow (zero shadowBlur during playback!)
  ctx.save();
  ctx.shadowColor = dark ? 'rgba(4, 7, 14, 0.72)' : 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 24;
  drawRoundRect(ctx, 0, 0, PHONE_W, PHONE_H, 50);
  ctx.fillStyle = dark ? '#10141B' : '#94A3B8';
  ctx.fill();
  ctx.restore();

  // Titanium rim bevel edge
  const rimGrad = ctx.createLinearGradient(0, 0, PHONE_W, PHONE_H);
  if (dark) {
    rimGrad.addColorStop(0, '#556072');
    rimGrad.addColorStop(0.35, '#1D232D');
    rimGrad.addColorStop(0.7, '#13171F');
    rimGrad.addColorStop(1, '#444E61');
  } else {
    rimGrad.addColorStop(0, '#E8EEF5');
    rimGrad.addColorStop(0.35, '#8A97AA');
    rimGrad.addColorStop(0.7, '#6E7C90');
    rimGrad.addColorStop(1, '#D1DBE8');
  }
  drawRoundRect(ctx, 0, 0, PHONE_W, PHONE_H, 50);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Side hardware buttons
  ctx.fillStyle = dark ? '#2B3240' : '#7B889B';
  drawRoundRect(ctx, -3, 134, 3.5, 28, 2);
  ctx.fill();
  drawRoundRect(ctx, -3, 180, 3.5, 48, 2);
  ctx.fill();
  drawRoundRect(ctx, -3, 238, 3.5, 48, 2);
  ctx.fill();
  drawRoundRect(ctx, PHONE_W - 0.5, 198, 3.5, 66, 2);
  ctx.fill();

  // Inner black glass bezel
  drawRoundRect(ctx, 9, 9, PHONE_W - 18, PHONE_H - 18, 42);
  ctx.fillStyle = '#0A0D12';
  ctx.fill();

  return c;
}

function renderShadowRectCanvas(
  w: number,
  h: number,
  r: number,
  blur: number,
  offsetY: number,
  alpha: number,
  pad: number
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w + pad * 2, h + pad * 2);
  ctx.save();
  ctx.shadowColor = `rgba(6, 10, 18, ${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
  drawRoundRect(ctx, pad, pad, w, h, r);
  ctx.fillStyle = `rgba(6, 10, 18, ${Math.min(1, alpha * 0.9)})`;
  ctx.fill();
  ctx.restore();
  return c;
}

function renderGlowCanvas(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 2, half, half, half);
  for (const [pos, color] of stops) g.addColorStop(pos, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function renderQrBitmap(
  seed: string,
  size: number,
  pad: number,
  scale: number,
  opts?: { caption?: string; voided?: boolean; borderColor?: string }
): HTMLCanvasElement {
  const captionH = opts?.caption ? 14 : 0;
  const cardW = size + pad * 2;
  const cardH = size + pad * 2 + captionH;
  const [c, ctx] = makeCanvas(cardW * scale, cardH * scale);
  ctx.scale(scale, scale);
  drawQrCardOnCanvas(ctx, {
    x: 0,
    y: 0,
    size,
    pad,
    seed,
    caption: opts?.caption,
    voided: opts?.voided,
    borderColor: opts?.borderColor,
    shadowAlpha: 0, // shadows handled by pre-rendered shadow bitmaps
  });
  return c;
}

function renderPlansBaseCanvas(
  pal: PromoPalette,
  isOneTime: boolean,
  highlightPlanKey: VerticalPack['primaryPlanKey'],
  scale: number
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(SCREEN_W * scale, SCREEN_H * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawStaticHeader(ctx, 'NovaBook', pal);

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = `800 12px ${SANS}`;
  ctx.fillText('Choose your venue plan', 14, 92);
  ctx.fillStyle = pal.muted;
  ctx.font = `500 8px ${SANS}`;
  ctx.fillText('Direct UPI · No auto-debit · Instant setup', 14, 105);

  // Segmented billing toggle pill track
  drawRoundRect(ctx, 12, 118, 262, 32, 16);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.strokeStyle = pal.divider;
  ctx.lineWidth = 1;
  ctx.stroke();

  const thumbX = isOneTime ? 143 : 16;
  drawCeramicBoxCached(ctx, thumbX, 122, 127, 24, 12, pal.surfaceHi, pal);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 8.5px ${SANS}`;
  ctx.fillStyle = !isOneTime ? pal.ink : pal.muted;
  ctx.fillText('Monthly Rent', 79.5, 134.5);
  ctx.fillStyle = isOneTime ? pal.ink : pal.muted;
  ctx.fillText('One-Time Buy', 206.5, 134.5);

  // Exact 4 vertical plan cards
  NOVABOOK_PLANS.forEach((plan, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = 12 + col * 134;
    const py = 162 + row * 86;
    const isHero = plan.key === highlightPlanKey;
    const val = isOneTime ? plan.oneTimePrice : plan.monthlyPrice;

    drawCeramicBoxCached(
      ctx,
      px,
      py,
      128,
      78,
      14,
      isHero ? pal.surfaceHi : pal.surface,
      pal,
      isHero ? 'rgba(255, 90, 31, 0.56)' : undefined,
      1.4
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.ink;
    ctx.font = `800 9.5px ${SANS}`;
    ctx.fillText(plan.name, px + 10, py + 17);
    ctx.fillStyle = pal.muted;
    ctx.font = `500 7px ${SANS}`;
    ctx.fillText(plan.unitLabel, px + 10, py + 29);

    ctx.fillStyle = pal.ink;
    ctx.font = `800 14.5px ${SANS}`;
    ctx.fillText(formatINR(val), px + 10, py + 50);
    const numW = ctx.measureText(formatINR(val)).width;
    ctx.fillStyle = pal.muted;
    ctx.font = `700 7px ${SANS}`;
    ctx.fillText(isOneTime ? 'once' : '/mo', px + 13 + numW, py + 51);

    ctx.fillStyle = pal.accentText;
    ctx.font = `600 6.8px ${SANS}`;
    ctx.fillText(
      `+Counter ${isOneTime ? formatINR(plan.counterAddonOneTime) : `${formatINR(plan.counterAddonMonthly)}/mo`}`,
      px + 10,
      py + 66
    );
  });

  // Standalone Counter Site POS card (Monthly Only)
  drawCeramicBoxCached(ctx, 12, 342, 262, 56, 15, pal.surface, pal);
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = `800 9.5px ${SANS}`;
  ctx.fillText('Counter Site POS', 24, 364);
  ctx.fillStyle = pal.muted;
  ctx.font = `500 7.2px ${SANS}`;
  ctx.fillText('Monthly Only · Walk-ins & UPI QR', 24, 378);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.ink;
  ctx.font = `800 13.5px ${SANS}`;
  ctx.fillText(formatINR(STANDALONE_COUNTER_MONTHLY), 262, 366);
  ctx.fillStyle = pal.muted;
  ctx.font = `700 7px ${SANS}`;
  ctx.fillText('/mo', 262, 378);

  drawStaticDock(ctx, 'store', pal);
  return c;
}

/** Build all offscreen bitmaps ONCE before recording starts (dpr = 1 strictly). */
export function createPromoCache(
  format: StudioFormat,
  preset: StudioPreset,
  packId: VerticalPackId,
  canvasWidth: number,
  canvasHeight: number
): PromoBitmapCache {
  const pack = VERTICAL_PACKS[packId];
  const is916 = format === '9:16';
  const stageW = is916 ? 450 : 1280;
  const stageH = is916 ? 800 : 720;
  const pixelScale = canvasWidth / stageW;
  // Crisp sprites scaled cleanly to target buffer (ultra-fast on 540x960 live preview, razor-sharp on 720p/1080p export)
  const spriteScale = Math.min(2.4, Math.max(1.3, pixelScale * 1.15));

  // 1. Studio backdrops
  const [porcelainBg, pCtx] = makeCanvas(canvasWidth, canvasHeight);
  pCtx.fillStyle = '#E6ECF2';
  pCtx.fillRect(0, 0, canvasWidth, canvasHeight);
  const pg1 = pCtx.createRadialGradient(
    canvasWidth * 0.18,
    canvasHeight * 0.08,
    10,
    canvasWidth * 0.18,
    canvasHeight * 0.08,
    canvasWidth * 0.95
  );
  pg1.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  pg1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = pg1;
  pCtx.fillRect(0, 0, canvasWidth, canvasHeight);
  const pg2 = pCtx.createRadialGradient(
    canvasWidth * 0.86,
    canvasHeight * 0.9,
    10,
    canvasWidth * 0.86,
    canvasHeight * 0.9,
    canvasWidth * 0.85
  );
  pg2.addColorStop(0, 'rgba(186, 200, 218, 0.42)');
  pg2.addColorStop(1, 'rgba(186, 200, 218, 0)');
  pCtx.fillStyle = pg2;
  pCtx.fillRect(0, 0, canvasWidth, canvasHeight);

  const [obsidianBg, oCtx] = makeCanvas(canvasWidth, canvasHeight);
  oCtx.fillStyle = '#0B0E14';
  oCtx.fillRect(0, 0, canvasWidth, canvasHeight);
  const og1 = oCtx.createRadialGradient(
    canvasWidth * 0.22,
    canvasHeight * 0.14,
    10,
    canvasWidth * 0.22,
    canvasHeight * 0.14,
    canvasWidth * 0.82
  );
  og1.addColorStop(0, 'rgba(201, 146, 74, 0.17)');
  og1.addColorStop(1, 'rgba(201, 146, 74, 0)');
  oCtx.fillStyle = og1;
  oCtx.fillRect(0, 0, canvasWidth, canvasHeight);
  const og2 = oCtx.createRadialGradient(
    canvasWidth * 0.82,
    canvasHeight * 0.84,
    10,
    canvasWidth * 0.82,
    canvasHeight * 0.84,
    canvasWidth * 0.88
  );
  og2.addColorStop(0, 'rgba(56, 102, 168, 0.18)');
  og2.addColorStop(1, 'rgba(56, 102, 168, 0)');
  oCtx.fillStyle = og2;
  oCtx.fillRect(0, 0, canvasWidth, canvasHeight);

  const [coronaWash, cwCtx] = makeCanvas(canvasWidth, canvasHeight);
  const cwg = cwCtx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.42,
    6,
    canvasWidth * 0.5,
    canvasHeight * 0.42,
    canvasWidth * 0.78
  );
  cwg.addColorStop(0, 'rgba(245, 210, 140, 0.46)');
  cwg.addColorStop(0.5, 'rgba(201, 146, 74, 0.15)');
  cwg.addColorStop(1, 'rgba(201, 146, 74, 0)');
  cwCtx.fillStyle = cwg;
  cwCtx.fillRect(0, 0, canvasWidth, canvasHeight);

  // 2. Chassis & Soft Shadow bitmaps
  const chassisLight = renderChassisCanvas(false, spriteScale);
  const chassisDark = renderChassisCanvas(true, spriteScale);
  const pushCardShadow = renderShadowRectCanvas(344, 64, 18, 28, 12, 0.46, 38);
  const endCard916Shadow = renderShadowRectCanvas(394, 266, 26, 36, 16, 0.62, 38);
  const endCtaShadow = renderShadowRectCanvas(290, 52, 26, 22, 8, 0.44, 22);
  const eclipseGlowHalo = renderGlowCanvas(110, [
    [0, 'rgba(245, 210, 140, 0.72)'],
    [0.45, 'rgba(201, 146, 74, 0.28)'],
    [1, 'rgba(201, 146, 74, 0)'],
  ]);
  const qrFloatShadow = renderShadowRectCanvas(100, 114, 12, 22, 10, 0.36, 30);
  const confirmCardShadow = renderShadowRectCanvas(246, 258, 20, 26, 12, 0.24, 27);

  // 3. Pre-rendered crisp pure #FFFFFF-backed QR bitmaps
  const chosenAddon = pack.addons[pack.activeAddonIndex];
  const posAddonTotal = pack.bookingTotal + chosenAddon.price;
  const qrBookingPass = renderQrBitmap(`${pack.passCode}:${pack.bookingTotal}`, 88, 8, spriteScale, {
    caption: pack.passCode,
  });
  const qrPosBase = renderQrBitmap(`UPI:${pack.brandName}:${pack.bookingTotal}`, 76, 7, spriteScale);
  const qrPosWithAddon = renderQrBitmap(`UPI:${pack.brandName}:${posAddonTotal}`, 76, 7, spriteScale);
  const qrPosFloatBase = renderQrBitmap(`UPI:${pack.brandName}:${pack.bookingTotal}`, 86, 7, spriteScale, {
    caption: `${formatINR(pack.bookingTotal)} · Scan UPI`,
    borderColor: 'rgba(255, 90, 31, 0.36)',
  });
  const qrPosFloatAddon = renderQrBitmap(`UPI:${pack.brandName}:${posAddonTotal}`, 86, 7, spriteScale, {
    caption: `${formatINR(posAddonTotal)} · Scan UPI`,
    borderColor: 'rgba(255, 90, 31, 0.36)',
  });
  const qrSyncConfirmed = renderQrBitmap(`${pack.passCode}:${pack.bookingTotal}`, 92, 8, spriteScale, {
    caption: pack.passCode,
  });
  const qrSyncVoided = renderQrBitmap(`${pack.passCode}:${pack.bookingTotal}`, 92, 8, spriteScale, {
    caption: pack.passCode,
    voided: true,
  });

  // 4. Static Booking Base Screen
  const [screenBookBase, bCtx] = makeCanvas(SCREEN_W * spriteScale, SCREEN_H * spriteScale);
  bCtx.scale(spriteScale, spriteScale);
  bCtx.fillStyle = PALETTE_LIGHT.bg;
  bCtx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawStaticHeader(bCtx, pack.brandName, PALETTE_LIGHT);
  bCtx.fillStyle = PALETTE_LIGHT.ink;
  bCtx.font = `800 11.5px ${SANS}`;
  bCtx.textAlign = 'left';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('Book a Slot', 12, 92);
  bCtx.fillStyle = PALETTE_LIGHT.muted;
  bCtx.font = `500 8.5px ${SANS}`;
  bCtx.fillText(pack.cityTag, 12, 104);
  bCtx.fillStyle = PALETTE_LIGHT.accentText;
  bCtx.font = `700 8.5px ${MONO}`;
  bCtx.textAlign = 'right';
  bCtx.fillText('Live Lock', 274, 96);

  drawCeramicBoxCached(bCtx, 12, 114, 262, 42, 13, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  const days = [
    { d: 'Mon', n: '28' },
    { d: 'Tue', n: '29', active: true },
    { d: 'Wed', n: '30' },
    { d: 'Thu', n: '31' },
    { d: 'Fri', n: '01' },
  ];
  const dw = 250 / 5;
  days.forEach((w, i) => {
    const dx = 18 + i * dw;
    if (w.active) {
      drawRoundRect(bCtx, dx + 2, 119, dw - 4, 32, 9);
      bCtx.fillStyle = '#FF5A1F';
      bCtx.fill();
    }
    bCtx.textAlign = 'center';
    bCtx.fillStyle = w.active ? 'rgba(255,255,255,0.85)' : PALETTE_LIGHT.muted;
    bCtx.font = `600 7px ${SANS}`;
    bCtx.fillText(w.d, dx + dw / 2, 129);
    bCtx.fillStyle = w.active ? '#FFFFFF' : PALETTE_LIGHT.inkSoft;
    bCtx.font = `800 11px ${SANS}`;
    bCtx.fillText(w.n, dx + dw / 2, 142);
  });

  // Unselected unit pads (active highlight ring drawn dynamically per frame for unit 0)
  pack.units.forEach((u, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = 12 + col * 134;
    const py = 166 + row * 62;
    const isBusy = u.state === 'busy';
    bCtx.save();
    bCtx.globalAlpha = isBusy ? 0.56 : 1;
    drawCeramicBoxCached(bCtx, px, py, 128, 54, 13, PALETTE_LIGHT.surface, PALETTE_LIGHT);
    bCtx.textAlign = 'left';
    bCtx.fillStyle = PALETTE_LIGHT.muted;
    bCtx.font = `700 8px ${MONO}`;
    bCtx.fillText(u.code, px + 9, py + 15);
    if (i > 0) {
      bCtx.textAlign = 'right';
      bCtx.fillStyle = isBusy ? PALETTE_LIGHT.muted : PALETTE_LIGHT.okText;
      bCtx.font = `700 7.5px ${SANS}`;
      bCtx.fillText(isBusy ? 'In Use' : 'Open', px + 119, py + 15);
    }
    bCtx.textAlign = 'left';
    bCtx.fillStyle = PALETTE_LIGHT.ink;
    bCtx.font = `800 9.5px ${SANS}`;
    bCtx.fillText(u.name, px + 9, py + 32);
    bCtx.fillStyle = PALETTE_LIGHT.muted;
    bCtx.font = `600 8px ${MONO}`;
    bCtx.fillText(`${formatINR(u.hourlyRate)}/hr`, px + 9, py + 45);
    bCtx.restore();
  });

  // Peak Equalizer container
  drawCeramicBoxCached(bCtx, 12, 294, 262, 92, 14, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  bCtx.textAlign = 'left';
  bCtx.fillStyle = PALETTE_LIGHT.inkSoft;
  bCtx.font = `700 8.5px ${SANS}`;
  bCtx.fillText('Peak Slot Equalizer', 22, 310);

  // Summary container + Confirm button
  drawCeramicBoxCached(bCtx, 12, 398, 262, 54, 15, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  bCtx.textAlign = 'left';
  bCtx.fillStyle = PALETTE_LIGHT.muted;
  bCtx.font = `600 8px ${SANS}`;
  bCtx.fillText(
    `${pack.selectedUnitName} · ${pack.durationHours} hr · ${pack.playerCountLabel}`,
    22,
    416
  );
  bCtx.fillStyle = PALETTE_LIGHT.ink;
  bCtx.font = `800 16px ${SANS}`;
  bCtx.fillText(formatINR(pack.bookingTotal), 22, 436);
  drawRoundRect(bCtx, 178, 409, 86, 32, 10);
  bCtx.fillStyle = '#FF5A1F';
  bCtx.fill();
  bCtx.textAlign = 'center';
  bCtx.fillStyle = '#FFFFFF';
  bCtx.font = `800 9.5px ${SANS}`;
  bCtx.fillText('Confirm Slot', 221, 425.5);
  drawStaticDock(bCtx, 'book', PALETTE_LIGHT);

  // 5. Slot Locked Live Popup Card (cached)
  const [popupConfirmLight, pcCtx] = makeCanvas(246 * spriteScale, 258 * spriteScale);
  pcCtx.scale(spriteScale, spriteScale);
  drawRoundRect(pcCtx, 0, 0, 246, 258, 20);
  pcCtx.fillStyle = PALETTE_LIGHT.surfaceHi;
  pcCtx.fill();
  pcCtx.strokeStyle = PALETTE_LIGHT.border;
  pcCtx.lineWidth = 1;
  pcCtx.stroke();

  pcCtx.beginPath();
  pcCtx.arc(123, 36, 17, 0, Math.PI * 2);
  pcCtx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  pcCtx.fill();
  pcCtx.strokeStyle = '#10B981';
  pcCtx.lineWidth = 2.6;
  pcCtx.lineCap = 'round';
  pcCtx.lineJoin = 'round';
  pcCtx.beginPath();
  pcCtx.moveTo(116, 36);
  pcCtx.lineTo(121, 41);
  pcCtx.lineTo(131, 30);
  pcCtx.stroke();

  pcCtx.textAlign = 'center';
  pcCtx.textBaseline = 'middle';
  pcCtx.fillStyle = PALETTE_LIGHT.ink;
  pcCtx.font = `800 12.5px ${SANS}`;
  pcCtx.fillText('Slot Locked Live', 123, 68);
  pcCtx.fillStyle = PALETTE_LIGHT.muted;
  pcCtx.font = `500 8.5px ${SANS}`;
  pcCtx.fillText(
    `${pack.selectedUnitName} · ${pack.slotLabel} · ${pack.durationHours} hr · ${pack.playerCountLabel}`,
    123,
    82
  );
  pcCtx.drawImage(qrBookingPass, 71, 93, 104, 118);

  pcCtx.strokeStyle = PALETTE_LIGHT.divider;
  pcCtx.setLineDash([3, 3]);
  pcCtx.beginPath();
  pcCtx.moveTo(16, 226);
  pcCtx.lineTo(230, 226);
  pcCtx.stroke();
  pcCtx.setLineDash([]);
  pcCtx.textAlign = 'left';
  pcCtx.fillStyle = PALETTE_LIGHT.inkSoft;
  pcCtx.font = `700 9px ${SANS}`;
  pcCtx.fillText(pack.customerName, 16, 242);
  pcCtx.textAlign = 'right';
  pcCtx.fillStyle = PALETTE_LIGHT.okText;
  pcCtx.font = `800 10.5px ${MONO}`;
  pcCtx.fillText(`${formatINR(pack.bookingTotal)} · Confirmed`, 230, 242);

  // 6. Static Counter POS Base Screen
  const [screenPosBase, posCtx] = makeCanvas(SCREEN_W * spriteScale, SCREEN_H * spriteScale);
  posCtx.scale(spriteScale, spriteScale);
  posCtx.fillStyle = PALETTE_LIGHT.bg;
  posCtx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawStaticHeader(posCtx, 'Counter POS', PALETTE_LIGHT);
  drawCeramicBoxCached(posCtx, 12, 86, 127, 46, 13, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  drawCeramicBoxCached(posCtx, 147, 86, 127, 46, 13, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  posCtx.textAlign = 'left';
  posCtx.textBaseline = 'middle';
  posCtx.fillStyle = PALETTE_LIGHT.muted;
  posCtx.font = `700 7.5px ${SANS}`;
  posCtx.fillText('UPI Collected', 22, 102);
  posCtx.fillText('Cash Shift', 157, 102);
  posCtx.fillStyle = PALETTE_LIGHT.ink;
  posCtx.font = `800 13.5px ${SANS}`;
  posCtx.fillText(formatINR(940), 157, 120);

  drawCeramicBoxCached(
    posCtx,
    12,
    144,
    262,
    124,
    16,
    PALETTE_LIGHT.surfaceHi,
    PALETTE_LIGHT,
    'rgba(255, 90, 31, 0.52)',
    1.5
  );
  posCtx.textAlign = 'left';
  posCtx.fillStyle = PALETTE_LIGHT.ink;
  posCtx.font = `800 10.5px ${SANS}`;
  posCtx.fillText(pack.selectedUnitName, 24, 164);
  posCtx.textAlign = 'right';
  posCtx.fillStyle = '#FF5A1F';
  posCtx.font = `700 8px ${MONO}`;
  posCtx.fillText('Running', 262, 164);
  posCtx.fillStyle = PALETTE_LIGHT.muted;
  posCtx.font = `600 8.5px ${SANS}`;
  posCtx.fillText(`${pack.walkInName} · ${pack.playerCountLabel}`, 262, 198);

  drawCeramicBoxCached(posCtx, 12, 282, 262, 114, 16, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  posCtx.textAlign = 'left';
  posCtx.fillStyle = PALETTE_LIGHT.muted;
  posCtx.font = `700 8px ${SANS}`;
  posCtx.fillText('Dynamic UPI Checkout', 24, 304);
  posCtx.fillStyle = PALETTE_LIGHT.accentText;
  posCtx.font = `700 8px ${MONO}`;
  posCtx.fillText('venue.demo@upi', 24, 376);
  drawStaticDock(posCtx, 'pos', PALETTE_LIGHT);

  // 7. Static Plans Base Screens (both Monthly & One-Time, Light & Dark!)
  const screenPlansMonthlyLight = renderPlansBaseCanvas(PALETTE_LIGHT, false, pack.primaryPlanKey, spriteScale);
  const screenPlansOneTimeLight = renderPlansBaseCanvas(PALETTE_LIGHT, true, pack.primaryPlanKey, spriteScale);
  const screenPlansMonthlyDark = renderPlansBaseCanvas(PALETTE_DARK, false, pack.primaryPlanKey, spriteScale);
  const screenPlansOneTimeDark = renderPlansBaseCanvas(PALETTE_DARK, true, pack.primaryPlanKey, spriteScale);

  // 8. Static Pass Sync Base Screen
  const [screenSyncBase, sCtx] = makeCanvas(SCREEN_W * spriteScale, SCREEN_H * spriteScale);
  sCtx.scale(spriteScale, spriteScale);
  sCtx.fillStyle = PALETTE_LIGHT.bg;
  sCtx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawStaticHeader(sCtx, 'Live Pass Sync', PALETTE_LIGHT);
  drawCeramicBoxCached(sCtx, 12, 88, 262, 68, 15, PALETTE_LIGHT.surface, PALETTE_LIGHT);
  sCtx.textAlign = 'left';
  sCtx.textBaseline = 'middle';
  sCtx.fillStyle = PALETTE_LIGHT.muted;
  sCtx.font = `700 7.8px ${MONO}`;
  sCtx.fillText('COUNTER DESK', 22, 105);
  sCtx.fillStyle = PALETTE_LIGHT.ink;
  sCtx.font = `800 10px ${SANS}`;
  sCtx.fillText(`${pack.passCode} · ${pack.customerName}`, 22, 126);
  sCtx.fillStyle = PALETTE_LIGHT.muted;
  sCtx.font = `500 7.5px ${SANS}`;
  sCtx.fillText(`${pack.selectedUnitName} · ${pack.slotLabel}`, 22, 140);
  drawStaticDock(sCtx, 'passes', PALETTE_LIGHT);

  // 9. Pre-rendered Dynamic Island + status bar + home gesture pill (light & dark)
  const renderStatusBarOverlay = (dark: boolean): HTMLCanvasElement => {
    const [sb, sbCtx] = makeCanvas(SCREEN_W * spriteScale, SCREEN_H * spriteScale);
    sbCtx.scale(spriteScale, spriteScale);
    const ink = dark ? '#F2F4F8' : '#181D27';

    sbCtx.fillStyle = ink;
    sbCtx.font = `700 9.5px ${SANS}`;
    sbCtx.textAlign = 'left';
    sbCtx.textBaseline = 'middle';
    sbCtx.fillText('9:41', 22, 19);

    drawRoundRect(sbCtx, 102, 8, 82, 22, 11);
    sbCtx.fillStyle = '#05070B';
    sbCtx.fill();
    sbCtx.beginPath();
    sbCtx.arc(172, 19, 3.8, 0, Math.PI * 2);
    sbCtx.fillStyle = '#1E293B';
    sbCtx.fill();

    sbCtx.strokeStyle = ink;
    sbCtx.lineWidth = 1.1;
    drawRoundRect(sbCtx, 250, 14.5, 16, 9, 2.5);
    sbCtx.stroke();
    sbCtx.fillStyle = ink;
    drawRoundRect(sbCtx, 252, 16.5, 10, 5, 1.2);
    sbCtx.fill();

    drawRoundRect(sbCtx, 94, 606, 98, 3.5, 2);
    sbCtx.fillStyle = dark ? 'rgba(255,255,255,0.34)' : 'rgba(24,29,39,0.22)';
    sbCtx.fill();
    return sb;
  };
  const statusBarLight = renderStatusBarOverlay(false);
  const statusBarDark = renderStatusBarOverlay(true);

  // 10. Pre-measure text widths ONCE so hot loop never calls measureText
  pCtx.font = `800 34px ${SANS}`;
  const hookStrikeWidth916 = pCtx.measureText(pack.scene1Hook.strike).width;
  pCtx.font = `800 56px ${SANS}`;
  const hookStrikeWidth169 = pCtx.measureText(pack.scene1Hook.strike).width;
  pCtx.font = `800 46px ${SANS}`;
  const endSysWidth169 = pCtx.measureText('system. ').width;

  const planOneTimeWidth: Record<string, number> = {};
  const planMonthlyWidth: Record<string, number> = {};
  pCtx.font = `800 14.5px ${SANS}`;
  for (const plan of NOVABOOK_PLANS) {
    planMonthlyWidth[plan.key] = pCtx.measureText(formatINR(plan.monthlyPrice)).width;
    planOneTimeWidth[plan.key] = pCtx.measureText(formatINR(plan.oneTimePrice)).width;
  }

  // 11. Pre-format currency & addon labels ONCE so hot loop avoids toLocaleString allocations
  const bookingTotalStr = formatINR(pack.bookingTotal);
  const upiCollectedBaseStr = formatINR(1860);
  const upiCollectedAddonStr = formatINR(1860 + chosenAddon.price);
  const posTotalBaseStr = bookingTotalStr;
  const posTotalAddonStr = formatINR(posAddonTotal);
  const posSubBaseStr = `Session ${bookingTotalStr}`;
  const posSubAddonStr = `Session ${bookingTotalStr} + ${chosenAddon.label} ${formatINR(chosenAddon.price)}`;
  const addonPriceStrs = pack.addons.map((a) => `+${formatINR(a.price)}`);
  const addonSelectedLabels = pack.addons.map((a) => `✓ ${a.label}`);

  return {
    format,
    preset,
    packId,
    canvasWidth,
    canvasHeight,
    stageW,
    stageH,
    pixelScale,
    porcelainBg,
    obsidianBg,
    coronaWash,
    chassisLight,
    chassisDark,
    pushCardShadow,
    endCard916Shadow,
    endCtaShadow,
    eclipseGlowHalo,
    qrFloatShadow,
    confirmCardShadow,
    qrBookingPass,
    qrPosBase,
    qrPosWithAddon,
    qrPosFloatBase,
    qrPosFloatAddon,
    qrSyncConfirmed,
    qrSyncVoided,
    screenBookBase,
    screenPosBase,
    screenPlansMonthlyLight,
    screenPlansOneTimeLight,
    screenPlansMonthlyDark,
    screenPlansOneTimeDark,
    screenSyncBase,
    popupConfirmLight,
    statusBarLight,
    statusBarDark,
    hookStrikeWidth916,
    hookStrikeWidth169,
    endSysWidth169,
    planOneTimeWidth,
    planMonthlyWidth,
    bookingTotalStr,
    upiCollectedBaseStr,
    upiCollectedAddonStr,
    posTotalBaseStr,
    posTotalAddonStr,
    posSubBaseStr,
    posSubAddonStr,
    addonPriceStrs,
    addonSelectedLabels,
  };
}
