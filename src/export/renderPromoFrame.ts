import {
  VERTICAL_PACKS,
  clamp01,
  easeInOutCubic,
  easeInOutQuart,
  easeOutCubic,
  easeOutQuint,
  formatTimeMMSS,
  lerp,
  lerpHex,
  segProgress,
  springOut,
} from '../data/promoConfig';
import {
  CHASSIS_PAD,
  PALETTE_LIGHT,
  PHONE_H,
  PHONE_W,
  PromoBitmapCache,
  SCREEN_H,
  SCREEN_W,
  drawNovaBookMarkCached,
} from './promoCache';
import { drawRoundRect } from './qrCanvas';

const SANS = '"Plus Jakarta Sans", "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.14;
  const dist = 46 + (i % 4) * 20;
  const colors = ['#FF5A1F', '#10B981', '#F59E0B', '#0EA5E9', '#F43F5E'];
  return {
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist - 14,
    rot: (i * 53) % 360,
    color: colors[i % colors.length],
    size: i % 3 === 0 ? 6 : 4.5,
  };
});

/** Pre-cached eclipse toggle drawing — ZERO shadowBlur calls per frame! */
function drawFastEclipseToggle(
  ctx: CanvasRenderingContext2D,
  cache: PromoBitmapCache,
  cx: number,
  cy: number,
  progress: number,
  scale = 0.82,
  highlightRing = 0
) {
  const p = clamp01(progress);
  const w = 60;
  const h = 30;
  const dome = 26;
  const pad = 2;
  const maxSlide = w - dome - pad * 2 - 2;
  // Strictly monotonic slide right (zero leftward bounce/overshoot)
  const domeX = lerp(0, maxSlide, p);
  const distFromMid = Math.abs(p - 0.5);
  const coronaOp = clamp01(1 - distFromMid / 0.36);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Pre-rendered golden bloom halo bitmap (instant drawImage)
  if (coronaOp > 0.02) {
    ctx.globalAlpha = coronaOp;
    ctx.drawImage(cache.eclipseGlowHalo, -55, -55, 110, 110);
    ctx.globalAlpha = 1;
  }

  if (highlightRing > 0.02) {
    drawRoundRect(ctx, -w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 999);
    ctx.strokeStyle = `rgba(255, 195, 102, ${highlightRing * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Track pill
  drawRoundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = lerpHex('#DCE4EE', '#171C26', p);
  ctx.fill();
  ctx.strokeStyle =
    coronaOp > 0.18
      ? `rgba(245, 210, 140, ${lerp(0.35, 0.9, coronaOp)})`
      : p > 0.5
        ? 'rgba(255, 240, 220, 0.28)'
        : 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Outer sun / moon subtle icons
  if (p > 0.62) {
    ctx.globalAlpha = clamp01((p - 0.62) / 0.35) * (1 - coronaOp * 0.85);
    ctx.strokeStyle = 'rgba(255, 244, 228, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-w / 2 + 12, 0, 3.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (p < 0.38) {
    ctx.globalAlpha = clamp01(1 - p / 0.38) * (1 - coronaOp * 0.85);
    ctx.fillStyle = 'rgba(45, 55, 72, 0.45)';
    ctx.beginPath();
    ctx.arc(w / 2 - 12, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Sliding convex frosted dome (soft layered circle shadow instead of shadowBlur)
  const dx = -w / 2 + pad + dome / 2 + domeX;
  ctx.beginPath();
  ctx.arc(dx, 2, dome / 2 + 1, 0, Math.PI * 2);
  ctx.fillStyle = p > 0.5 ? 'rgba(0,0,0,0.45)' : 'rgba(24,29,39,0.16)';
  ctx.fill();

  const domeFill = p < 0.5 ? '#F2F6FA' : '#1E2431';
  ctx.beginPath();
  ctx.arc(dx, 0, dome / 2, 0, Math.PI * 2);
  ctx.fillStyle = domeFill;
  ctx.fill();
  ctx.strokeStyle = p < 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(255,240,220,0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inner Sun core
  const sunOp = clamp01(1 - p / 0.28);
  if (sunOp > 0.02) {
    ctx.globalAlpha = sunOp;
    ctx.fillStyle = '#1F2633';
    ctx.strokeStyle = '#1F2633';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(dx, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(dx + Math.cos(a) * 6.8, Math.sin(a) * 6.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Inner Moon core
  const moonOp = clamp01((p - 0.72) / 0.28);
  if (moonOp > 0.02) {
    ctx.globalAlpha = moonOp;
    ctx.fillStyle = '#FFF4DC';
    ctx.beginPath();
    ctx.arc(dx, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E2431';
    ctx.beginPath();
    ctx.arc(dx + 2.6, -2.2, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Glowing Solar Eclipse Corona Ring (#F5D28C -> #C9924A)
  if (coronaOp > 0.02) {
    const cr = lerp(7.0, 9.8, coronaOp);
    ctx.globalAlpha = coronaOp;
    // Soft outer corona ring (layered alphas — zero shadowBlur!)
    ctx.beginPath();
    ctx.arc(dx, 0, cr + 2.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 210, 140, 0.34)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(dx, 0, cr, 0, Math.PI * 2);
    ctx.fillStyle = '#F5D28C';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx, 0, cr, Math.PI * 0.2, Math.PI * 1.15);
    ctx.strokeStyle = '#C9924A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(dx, 0, cr * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = '#090B10';
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/** Fast kinetic mask-reveal headline painter (precomputed widths, zero measureText churn!) */
function drawMaskedHeadlineFast(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lines: Array<{ text: string; color: string; strikeWidth?: number; strikeProgress?: number }>,
  fontSize: number,
  align: 'center' | 'left',
  progress: number,
  exitProgress: number,
  lineHeight = 1.08
) {
  const out = easeInOutQuart(exitProgress);
  if (progress <= 0.001 || out >= 0.999) return;

  ctx.save();
  ctx.translate(0, lerp(0, -22, out));
  ctx.font = `800 ${fontSize}px ${SANS}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  for (let idx = 0; idx < lines.length; idx++) {
    const ln = lines[idx];
    const lp = easeOutQuint(segProgress(progress, idx * 0.14, 0.72 + idx * 0.14));
    const ly = y + idx * fontSize * lineHeight;
    const clipH = fontSize * lineHeight + 10;

    ctx.save();
    ctx.beginPath();
    ctx.rect(align === 'center' ? x - 340 : x - 12, ly - 5, 680, clipH);
    ctx.clip();

    ctx.globalAlpha = (1 - out) * clamp01(lp * 1.65);
    const offsetY = lerp(clipH * 0.9, 0, lp);
    ctx.fillStyle = ln.color;
    ctx.fillText(ln.text, x, ly + offsetY);

    if (ln.strikeWidth && ln.strikeProgress && ln.strikeProgress > 0.01) {
      const sx = align === 'center' ? x - ln.strikeWidth / 2 : x;
      const sy = ly + offsetY + fontSize * 0.56;
      ctx.fillStyle = '#FF5A1F';
      drawRoundRect(ctx, sx, sy, ln.strikeWidth * ln.strikeProgress, fontSize * 0.09, 4);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Draw individual cached screen + its minimal dynamic overlays */
function drawActiveScreenFast(
  ctx: CanvasRenderingContext2D,
  cache: PromoBitmapCache,
  screenId: 'booking' | 'pos' | 'storefront' | 'passSync',
  state: {
    eclipseProgress: number;
    eclipseHighlight: number;
    darkMix: number;
    unitSelP: number;
    slotSelP: number;
    confirmP: number;
    confettiP: number;
    timerSeconds: number;
    addonP: number;
    billingMix: number;
    cancelP: number;
  }
) {
  const pack = VERTICAL_PACKS[cache.packId];

  if (screenId === 'booking') {
    ctx.drawImage(cache.screenBookBase, 0, 0, SCREEN_W, SCREEN_H);

    // Smoothly faded selected ring on unit 0
    const selMix = easeOutQuint(state.unitSelP);
    if (selMix > 0.02) {
      ctx.save();
      ctx.globalAlpha = selMix;
      drawRoundRect(ctx, 12, 166, 128, 54, 13);
      ctx.strokeStyle = '#FF5A1F';
      ctx.lineWidth = 1.65;
      ctx.stroke();
      ctx.restore();
    }
    const active = state.unitSelP > 0.25;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = active ? '#FF5A1F' : PALETTE_LIGHT.okText;
    ctx.font = `700 7.5px ${SANS}`;
    ctx.fillText(active ? 'Selected' : 'Open', 131, 181);

    // Dynamic Peak Slot Equalizer text & smoothly lifted bars
    const slotMix = easeOutQuint(state.slotSelP);
    ctx.fillStyle = PALETTE_LIGHT.accentText;
    ctx.font = `700 8.2px ${MONO}`;
    ctx.fillText(
      state.slotSelP > 0.25 ? `${pack.slotLabel} · ${pack.durationHours} hr` : 'Select time',
      264,
      310
    );

    const fills = [0.42, 0.68, 0.88, 0.76, 0.58, 0.34];
    const labels = ['4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM'];
    for (let i = 0; i < 6; i++) {
      const bx = 22 + i * 41;
      const isTarget = i === 2;
      const bh = 44 * (fills[i] + (isTarget ? slotMix * 0.1 : 0));
      drawRoundRect(ctx, bx, 366 - bh, 32, bh, 8);
      ctx.fillStyle = isTarget && slotMix > 0.05 ? lerpHex(PALETTE_LIGHT.bg, '#FF5A1F', slotMix) : PALETTE_LIGHT.bg;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = isTarget && slotMix > 0.25 ? '#FF5A1F' : PALETTE_LIGHT.muted;
      ctx.font = `700 7px ${SANS}`;
      ctx.fillText(labels[i], bx + 16, 377);
    }

    // Confirmed Digital Ceramic Pass overlay (gentle spring pop + pre-rendered shadow!)
    if (state.confirmP > 0.04) {
      const sc = lerp(0.86, 1, springOut(state.confirmP, 1.3));
      const ty = lerp(22, 0, easeOutQuint(state.confirmP));
      ctx.save();
      ctx.globalAlpha = clamp01(state.confirmP * 1.65);
      ctx.translate(143, 275 + ty);
      ctx.scale(sc, sc);
      ctx.drawImage(cache.confirmCardShadow, -150, -156, 300, 310);
      ctx.drawImage(cache.popupConfirmLight, -123, -129, 246, 258);

      if (state.confettiP > 0 && state.confettiP < 1) {
        const cp = easeOutQuint(state.confettiP);
        const cAlpha = 1 - state.confettiP * state.confettiP;
        ctx.globalAlpha = cAlpha;
        for (let i = 0; i < CONFETTI.length; i++) {
          const p = CONFETTI[i];
          ctx.fillStyle = p.color;
          const px = p.dx * cp;
          const py = -93 + p.dy * cp + state.confettiP * state.confettiP * 32;
          ctx.fillRect(px - p.size / 2, py - p.size * 0.3, p.size, p.size * 0.6);
        }
      }
      ctx.restore();
    }

    drawFastEclipseToggle(ctx, cache, 248, 51, state.eclipseProgress, 0.82, state.eclipseHighlight);
  } else if (screenId === 'pos') {
    ctx.drawImage(cache.screenPosBase, 0, 0, SCREEN_W, SCREEN_H);

    const addonApplied = state.addonP > 0.25;

    // Dynamic UPI collected KPI
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE_LIGHT.ink;
    ctx.font = `800 13.5px ${SANS}`;
    ctx.fillText(addonApplied ? cache.upiCollectedAddonStr : cache.upiCollectedBaseStr, 22, 120);

    // Ticking live timer
    ctx.font = `800 22px ${MONO}`;
    ctx.fillText(formatTimeMMSS(state.timerSeconds), 24, 198);

    // Quick Add-ons
    for (let idx = 0; idx < pack.addons.length; idx++) {
      const a = pack.addons[idx];
      const ax = 22 + idx * 82;
      const isSel = idx === pack.activeAddonIndex && addonApplied;
      drawRoundRect(ctx, ax, 218, 78, 36, 9);
      ctx.fillStyle = isSel ? 'rgba(255, 90, 31, 0.16)' : PALETTE_LIGHT.bg;
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#FF5A1F';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = isSel ? '#FF5A1F' : PALETTE_LIGHT.inkSoft;
      ctx.font = `700 7px ${SANS}`;
      ctx.fillText(isSel ? cache.addonSelectedLabels[idx] : a.label, ax + 39, 232);
      ctx.font = `800 7.5px ${MONO}`;
      ctx.fillText(cache.addonPriceStrs[idx], ax + 39, 244);
    }

    // Dynamic Checkout Total
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE_LIGHT.ink;
    ctx.font = `800 22px ${SANS}`;
    ctx.fillText(addonApplied ? cache.posTotalAddonStr : cache.posTotalBaseStr, 24, 332);
    ctx.fillStyle = PALETTE_LIGHT.muted;
    ctx.font = `500 7.6px ${SANS}`;
    ctx.fillText(addonApplied ? cache.posSubAddonStr : cache.posSubBaseStr, 24, 354);

    // Base recessed QR (fades slightly as exploded floating QR lifts off)
    ctx.drawImage(
      addonApplied ? cache.qrPosWithAddon : cache.qrPosBase,
      174,
      294,
      90,
      90
    );

    drawFastEclipseToggle(ctx, cache, 248, 51, state.eclipseProgress, 0.82, 0);
  } else if (screenId === 'storefront') {
    // Pure cross-fade of pre-rendered Light/Dark & Monthly/One-Time base screens (blazingly fast!)
    const bm = state.billingMix;
    const dm = state.darkMix;

    if (dm < 0.99) {
      ctx.globalAlpha = 1 - dm;
      ctx.drawImage(cache.screenPlansMonthlyLight, 0, 0, SCREEN_W, SCREEN_H);
      if (bm > 0.01) {
        ctx.globalAlpha = (1 - dm) * bm;
        ctx.drawImage(cache.screenPlansOneTimeLight, 0, 0, SCREEN_W, SCREEN_H);
      }
      ctx.globalAlpha = 1;
    }
    if (dm > 0.01) {
      ctx.globalAlpha = dm;
      ctx.drawImage(cache.screenPlansMonthlyDark, 0, 0, SCREEN_W, SCREEN_H);
      if (bm > 0.01) {
        ctx.globalAlpha = dm * bm;
        ctx.drawImage(cache.screenPlansOneTimeDark, 0, 0, SCREEN_W, SCREEN_H);
      }
      ctx.globalAlpha = 1;
    }

    drawFastEclipseToggle(ctx, cache, 248, 51, state.eclipseProgress, 0.82, state.eclipseHighlight);
  } else {
    // Live Pass Sync Screen
    ctx.drawImage(cache.screenSyncBase, 0, 0, SCREEN_W, SCREEN_H);
    const isCancelled = state.cancelP >= 0.45;

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isCancelled ? PALETTE_LIGHT.err : PALETTE_LIGHT.okText;
    ctx.font = `700 8px ${SANS}`;
    ctx.fillText(isCancelled ? 'Slot Freed' : 'Active Hold', 262, 105);

    drawRoundRect(ctx, 188, 118, 76, 26, 8);
    ctx.fillStyle = isCancelled ? '#64748B' : '#DC2626';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 8px ${SANS}`;
    ctx.fillText(isCancelled ? 'Cancelled' : 'Cancel Slot', 226, 131.5);

    ctx.fillStyle = isCancelled ? PALETTE_LIGHT.err : PALETTE_LIGHT.accentText;
    ctx.font = `700 8px ${MONO}`;
    ctx.fillText(isCancelled ? '— Synced in 0.2s —' : '— Real-Time Link —', 143, 178);

    const flipScaleY = 1 - Math.sin(clamp01(state.cancelP) * Math.PI) * 0.16;
    ctx.save();
    ctx.translate(143, 300);
    ctx.scale(1, flipScaleY);
    ctx.translate(-143, -300);

    drawRoundRect(ctx, 18, 198, 250, 210, 20);
    ctx.fillStyle = PALETTE_LIGHT.surfaceHi;
    ctx.fill();
    ctx.strokeStyle = isCancelled ? 'rgba(220, 38, 38, 0.56)' : 'rgba(16, 185, 129, 0.56)';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE_LIGHT.muted;
    ctx.font = `700 7.8px ${MONO}`;
    ctx.fillText('CUSTOMER PASS', 32, 218);
    ctx.textAlign = 'right';
    ctx.fillStyle = isCancelled ? PALETTE_LIGHT.err : PALETTE_LIGHT.okText;
    ctx.font = `800 8.5px ${SANS}`;
    ctx.fillText(isCancelled ? 'Cancelled' : 'Confirmed', 254, 218);

    // Pre-rendered white-backed QR (guaranteed pure white backing!)
    ctx.drawImage(isCancelled ? cache.qrSyncVoided : cache.qrSyncConfirmed, 89, 234, 108, 122);

    ctx.strokeStyle = PALETTE_LIGHT.divider;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(32, 368);
    ctx.lineTo(254, 368);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE_LIGHT.ink;
    ctx.font = `700 8.5px ${SANS}`;
    ctx.fillText(pack.selectedUnitName, 32, 384);
    ctx.textAlign = 'right';
    ctx.fillStyle = isCancelled ? PALETTE_LIGHT.err : PALETTE_LIGHT.ink;
    ctx.font = `800 9.5px ${MONO}`;
    ctx.fillText(isCancelled ? 'VOID' : cache.bookingTotalStr, 254, 384);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE_LIGHT.muted;
    ctx.font = `500 7.4px ${SANS}`;
    ctx.fillText(
      isCancelled
        ? 'Slot automatically reopened for customers.'
        : `${pack.slotLabel} · ${pack.durationHours} hr · ${pack.customerName}`,
      32,
      397
    );
    ctx.restore();

    drawFastEclipseToggle(ctx, cache, 248, 51, state.eclipseProgress, 0.82, 0);
  }
}

/**
 * ULTRA-FAST deterministic frame renderer using pre-rendered offscreen bitmap caches.
 * - ZERO ctx.filter = 'blur(...)'
 * - ZERO large per-frame ctx.shadowBlur
 * - ZERO full-frame radial gradient recreation
 * - ZERO measureText() churn inside loop
 */
export function renderPromoFrameCached(
  ctx: CanvasRenderingContext2D,
  elapsedMs: number,
  cache: PromoBitmapCache
): void {
  const { format, preset, packId, stageW, stageH, pixelScale } = cache;
  const pack = VERTICAL_PACKS[packId];
  const is916 = format === '9:16';

  const t =
    preset === '35s'
      ? {
          hookEnd: 3500,
          bookStart: 3500,
          posStart: 10000,
          posEnd: 17500,
          pushStart: 17500,
          pushEnd: 22000,
          plansStart: -1,
          syncStart: -1,
          eclipseStart: 22000,
          eclipseEnd: 28500,
          endStart: 28500,
        }
      : {
          hookEnd: 3500,
          bookStart: 3500,
          posStart: 10500,
          posEnd: 18500,
          pushStart: 18500,
          pushEnd: 23500,
          plansStart: 23500,
          syncStart: 31500,
          eclipseStart: 40000,
          eclipseEnd: 47500,
          endStart: 47500,
        };

  const eclipseClickTime = t.eclipseStart + 1850;
  // Strictly monotonic smooth slide — liquid-smooth quartic ease, zero bounce before corona!
  const eclipseProgress = easeInOutQuart(
    segProgress(elapsedMs, eclipseClickTime, eclipseClickTime + 2800)
  );
  const coronaPeak = clamp01(1 - Math.abs(eclipseProgress - 0.5) / 0.42);
  const darkMix = easeInOutQuart(clamp01((eclipseProgress - 0.22) / 0.56));

  // 1. STUDIO BACKDROP — two super-fast drawImage calls + golden corona sweep
  if (darkMix < 0.999) {
    ctx.globalAlpha = 1;
    ctx.drawImage(cache.porcelainBg, 0, 0);
  }
  if (darkMix > 0.001) {
    ctx.globalAlpha = darkMix;
    ctx.drawImage(cache.obsidianBg, 0, 0);
    ctx.globalAlpha = 1;
  }
  if (coronaPeak > 0.01) {
    // Gently expands corona halo during sweep into Obsidian dark mode
    const sweepScale = lerp(0.86, 1.38, eclipseProgress);
    const sw = cache.canvasWidth * sweepScale;
    const sh = cache.canvasHeight * sweepScale;
    ctx.globalAlpha = coronaPeak * 0.85;
    ctx.drawImage(
      cache.coronaWash,
      (cache.canvasWidth - sw) / 2,
      (cache.canvasHeight - sh) / 2 - cache.canvasHeight * 0.05,
      sw,
      sh
    );
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.scale(pixelScale, pixelScale);

  // 2. SCREEN TRANSITIONS (overlapping 0.4s eased cross-slide — ZERO hard cuts!)
  const TRANS_MS = 400;
  const screenAt = (ms: number): 'booking' | 'pos' | 'storefront' | 'passSync' => {
    if (ms >= t.eclipseStart) return 'storefront';
    if (t.syncStart > 0 && ms >= t.syncStart) return 'passSync';
    if (t.plansStart > 0 && ms >= t.plansStart) return 'storefront';
    if (ms >= t.posStart) return 'pos';
    return 'booking';
  };

  const currentScreen = screenAt(elapsedMs);
  let prevScreen: typeof currentScreen | null = null;
  let screenBlend = 1;

  const checkTransition = (boundaryMs: number, from: typeof currentScreen) => {
    if (boundaryMs > 0 && elapsedMs >= boundaryMs && elapsedMs < boundaryMs + TRANS_MS) {
      prevScreen = from;
      screenBlend = easeInOutQuart((elapsedMs - boundaryMs) / TRANS_MS);
    }
  };
  checkTransition(t.posStart, 'booking');
  if (t.plansStart > 0) {
    checkTransition(t.plansStart, 'pos');
    checkTransition(t.syncStart, 'storefront');
    checkTransition(t.eclipseStart, 'passSync');
  } else {
    checkTransition(t.eclipseStart, 'pos');
  }

  // Interaction states
  const unitSelP = segProgress(elapsedMs, t.bookStart + 1050, t.bookStart + 1450);
  const slotSelP = segProgress(elapsedMs, t.bookStart + 2300, t.bookStart + 2700);
  const confirmP = segProgress(elapsedMs, t.bookStart + 3650, t.bookStart + 4220);
  const confettiP = segProgress(elapsedMs, t.bookStart + 3700, t.bookStart + 5150);
  const posSec = Math.floor(Math.max(0, (elapsedMs - t.posStart) / 1000));
  const timerSeconds = pack.timerStartSeconds + Math.min(posSec, 12);
  const addonP = segProgress(elapsedMs, t.posStart + 2250, t.posStart + 2650);
  const qrExplodeP =
    springOut(segProgress(elapsedMs, t.posStart + 3650, t.posStart + 4550), 1.32) *
    (1 - easeInOutQuart(segProgress(elapsedMs, t.posEnd - 650, t.posEnd)));

  // Plans morph settles crisply onto EXACT repo prices (Monthly <-> One-Time Buy)
  let billingMix = 0;
  if (t.plansStart > 0 && elapsedMs >= t.plansStart && elapsedMs < t.syncStart) {
    billingMix = clamp01(
      easeInOutQuart(segProgress(elapsedMs, t.plansStart + 2050, t.plansStart + 2550)) -
        easeInOutQuart(segProgress(elapsedMs, t.plansStart + 5150, t.plansStart + 5650))
    );
  } else if (elapsedMs >= t.endStart) {
    billingMix = easeInOutQuart(segProgress(elapsedMs, t.endStart + 400, t.endStart + 950));
  }
  const cancelP = t.syncStart > 0 ? segProgress(elapsedMs, t.syncStart + 2950, t.syncStart + 3650) : 0;

  // 3. CONTINUOUS CINEMATIC CAMERA DRIFT & PUSH-IN ZOOM (alive every frame!)
  const baseScale = is916 ? 0.86 : 0.84;
  const cx = stageW / 2;
  const cy = stageH / 2;
  const baseX = is916 ? cx : cx + 270;
  const baseY = is916 ? cy + 78 : cy + 10;

  const driftX = Math.sin(elapsedMs * 0.00085) * 4.2;
  const driftY = Math.sin(elapsedMs * 0.00118 + 0.7) * 5.0;
  const driftRot = Math.sin(elapsedMs * 0.00062) * 0.0085;
  const driftSkew = Math.cos(elapsedMs * 0.00074) * 0.005;

  let tx = baseX;
  let ty = baseY;
  let sc = baseScale;
  let rotZ = 0;
  let skewY = 0;
  let phoneOp = 1;

  const eclipseZoomScale = is916 ? 1.72 : 1.62;
  const ecX = is916 ? cx - 105 * eclipseZoomScale : cx + 265 - 105 * eclipseZoomScale;
  const ecY = is916 ? cy + 257 * eclipseZoomScale + 44 : cy + 257 * eclipseZoomScale + 12;

  if (elapsedMs < t.bookStart) {
    const sw = easeOutQuint(segProgress(elapsedMs, 2150, t.bookStart));
    tx = baseX + driftX * 0.25;
    ty = lerp(stageH + 340, baseY, sw);
    sc = lerp(baseScale * 0.8, baseScale, sw);
    rotZ = lerp(-0.1, 0, sw) + driftRot * 0.4;
    phoneOp = clamp01(sw * 1.6);
  } else if (elapsedMs < t.posStart) {
    const en = easeInOutQuart(segProgress(elapsedMs, t.bookStart, t.bookStart + 900));
    const push = segProgress(elapsedMs, t.bookStart, t.posStart);
    tx = lerp(baseX, is916 ? baseX - 6 : baseX - 16, en) + driftX * 0.65;
    ty = baseY + driftY * 0.75;
    sc = baseScale * (1 + easeInOutCubic(push) * 0.032);
    rotZ = lerp(0, -0.022, en) + driftRot;
    skewY = lerp(0, 0.014, en) + driftSkew;
  } else if (elapsedMs < t.pushStart) {
    const en = easeInOutQuart(segProgress(elapsedMs, t.posStart, t.posStart + 950));
    const push = segProgress(elapsedMs, t.posStart, t.pushStart);
    tx = lerp(is916 ? baseX - 6 : baseX - 16, is916 ? baseX + 8 : baseX + 8, en) + driftX * 0.7;
    ty = lerp(baseY, is916 ? cy + 68 : cy + 8, en) + driftY * 0.7;
    sc = lerp(baseScale * 1.032, is916 ? 0.89 : 0.87, en) * (1 + easeInOutCubic(push) * 0.028);
    rotZ = lerp(-0.022, 0.022, en) + driftRot;
    skewY = lerp(0.014, -0.016, en) + driftSkew;
  } else if (elapsedMs < (t.plansStart > 0 ? t.plansStart : t.eclipseStart)) {
    const nxt = t.plansStart > 0 ? t.plansStart : t.eclipseStart;
    const en = easeInOutQuart(segProgress(elapsedMs, t.pushStart, t.pushStart + 900));
    const push = segProgress(elapsedMs, t.pushStart, nxt);
    tx = baseX + lerp(8, 0, en) + driftX * 0.55;
    ty = lerp(is916 ? cy + 68 : cy + 8, is916 ? cy + 136 : cy + 44, en) + driftY * 0.65;
    sc = lerp(is916 ? 0.915 : 0.895, is916 ? 0.77 : 0.79, en) * (1 + push * 0.022);
    rotZ = lerp(0.022, 0, en) + driftRot * 0.8;
    skewY = lerp(-0.016, 0, en) + driftSkew * 0.5;
  } else if (t.plansStart > 0 && elapsedMs < t.syncStart) {
    const en = easeInOutQuart(segProgress(elapsedMs, t.plansStart, t.plansStart + 900));
    const push = segProgress(elapsedMs, t.plansStart, t.syncStart);
    tx = baseX + driftX * 0.7;
    ty = lerp(is916 ? cy + 136 : cy + 44, baseY, en) + driftY * 0.75;
    sc = lerp(is916 ? 0.785 : 0.805, baseScale, en) * (1 + push * 0.032);
    rotZ = Math.sin(push * Math.PI * 2) * 0.015 + driftRot;
    skewY = driftSkew;
  } else if (t.syncStart > 0 && elapsedMs < t.eclipseStart) {
    const en = easeInOutQuart(segProgress(elapsedMs, t.syncStart, t.syncStart + 900));
    const push = segProgress(elapsedMs, t.syncStart, t.eclipseStart);
    tx = baseX + driftX * 0.6;
    ty = baseY + driftY * 0.7;
    sc = lerp(baseScale * 1.032, is916 ? 0.88 : 0.86, en) * (1 + push * 0.025);
    rotZ = lerp(0, 0.02, en) + driftRot;
    skewY = lerp(0, -0.014, en) + driftSkew;
  } else if (elapsedMs < t.endStart) {
    const zi = easeInOutQuart(segProgress(elapsedMs, t.eclipseStart, t.eclipseStart + 1400));
    const zo = easeInOutQuart(segProgress(elapsedMs, t.eclipseEnd - 1350, t.eclipseEnd));
    const zw = zi * (1 - zo);
    // Keep gentle breathing drift only when pulled back so Eclipse tap coordinates stay razor locked!
    const lockFactor = 1 - zw * 0.92;
    tx = lerp(baseX, ecX, zw) + driftX * lockFactor;
    ty = lerp(baseY, ecY, zw) + driftY * lockFactor;
    sc = lerp(baseScale, eclipseZoomScale, zw);
    rotZ = driftRot * lockFactor;
    skewY = driftSkew * lockFactor;
  } else {
    const en = easeOutQuint(segProgress(elapsedMs, t.endStart, t.endStart + 1150));
    const endPush = segProgress(elapsedMs, t.endStart, t.endStart + 6500);
    tx = lerp(baseX, is916 ? cx : cx + 280, en) + driftX * 0.55;
    ty = lerp(baseY, is916 ? cy - 138 : cy + 14, en) + driftY * 0.7;
    sc = lerp(baseScale, is916 ? 0.56 : 0.78, en) * (1 + endPush * 0.03);
    rotZ = lerp(0, 0.048, en) + driftRot * 0.75;
    skewY = lerp(0, -0.024, en) + driftSkew * 0.6;
  }

  // 4. HEADLINES
  const hx = is916 ? cx : 74;
  const hy = is916 ? 90 : cy - 58;
  const hAlign: 'center' | 'left' = is916 ? 'center' : 'left';
  const hSize = is916 ? 29 : 46;
  // Faster contrast crossover so headline text stays crisp through the golden corona midpoint
  const inkMix = easeInOutQuart(clamp01((darkMix - 0.22) / 0.32));
  const inkHead = lerpHex('#181D27', '#F2F4F8', inkMix);
  const strikeP = easeOutCubic(segProgress(elapsedMs, 850, 1450));

  // FIX 1: Hook headline fades completely to alpha = 0 by 2.14s strictly BEFORE the phone sweeps up at 2.15s!
  if (elapsedMs < 2140) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      is916 ? 286 : hy - 14,
      [
        { text: pack.scene1Hook.prefix, color: inkHead },
        {
          text: pack.scene1Hook.strike,
          color: lerpHex('#64748B', '#9AA3B5', darkMix),
          strikeWidth: is916 ? cache.hookStrikeWidth916 : cache.hookStrikeWidth169,
          strikeProgress: strikeP,
        },
      ],
      is916 ? 34 : 56,
      hAlign,
      segProgress(elapsedMs, 100, 920),
      segProgress(elapsedMs, 1740, 2120)
    );
    if (is916) {
      const wipeP = easeOutCubic(segProgress(elapsedMs, 1140, 1600));
      const fadeOut = 1 - easeOutCubic(segProgress(elapsedMs, 1740, 2100));
      if (wipeP * fadeOut > 0.01) {
        ctx.globalAlpha = wipeP * fadeOut;
        ctx.fillStyle = '#FF5A1F';
        ctx.font = `700 13.5px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.fillText('Meet NovaBook', cx, 388 + lerp(8, 0, wipeP));
        ctx.globalAlpha = 1;
      }
    }
  } else if (elapsedMs >= t.bookStart && elapsedMs < t.posStart) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.scene2Headline.line1, color: inkHead },
        { text: pack.scene2Headline.accent, color: '#FF5A1F' },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.bookStart + 120, t.bookStart + 1000),
      segProgress(elapsedMs, t.posStart - 420, t.posStart)
    );
  } else if (elapsedMs >= t.posStart && elapsedMs < t.pushStart) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.scene3Headline.line1, color: inkHead },
        { text: pack.scene3Headline.accent, color: '#FF5A1F' },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.posStart + 120, t.posStart + 1000),
      segProgress(elapsedMs, t.pushStart - 420, t.pushStart)
    );
  } else if (elapsedMs >= t.pushStart && elapsedMs < (t.plansStart > 0 ? t.plansStart : t.eclipseStart)) {
    const nxt = t.plansStart > 0 ? t.plansStart : t.eclipseStart;
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.scene4Headline.line1, color: inkHead },
        { text: pack.scene4Headline.accent, color: '#FF5A1F' },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.pushStart + 120, t.pushStart + 950),
      segProgress(elapsedMs, nxt - 420, nxt)
    );
  } else if (t.plansStart > 0 && elapsedMs >= t.plansStart && elapsedMs < t.syncStart) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.planToggleHeadline.line1, color: inkHead },
        { text: pack.planToggleHeadline.accent, color: '#FF5A1F' },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.plansStart + 150, t.plansStart + 1000),
      segProgress(elapsedMs, t.syncStart - 420, t.syncStart)
    );
  } else if (t.syncStart > 0 && elapsedMs >= t.syncStart && elapsedMs < t.eclipseStart) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.passSyncHeadline.line1, color: inkHead },
        { text: pack.passSyncHeadline.accent, color: '#FF5A1F' },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.syncStart + 150, t.syncStart + 1000),
      segProgress(elapsedMs, t.eclipseStart - 420, t.eclipseStart)
    );
  } else if (elapsedMs >= t.eclipseStart && elapsedMs < t.endStart) {
    drawMaskedHeadlineFast(
      ctx,
      hx,
      hy,
      [
        { text: pack.eclipseHeadline.line1, color: inkHead },
        {
          text: pack.eclipseHeadline.accent,
          color: darkMix > 0.4 ? '#F5D28C' : '#FF5A1F',
        },
      ],
      hSize,
      hAlign,
      segProgress(elapsedMs, t.eclipseStart + 250, t.eclipseStart + 1100),
      segProgress(elapsedMs, t.endStart - 480, t.endStart)
    );
  }

  // 5. SMARTPHONE CHASSIS & SCREEN (pre-rendered offscreen bitmaps!)
  if (phoneOp > 0.01) {
    ctx.save();
    ctx.globalAlpha = phoneOp;
    ctx.translate(tx, ty);
    ctx.rotate(rotZ);
    if (skewY !== 0) ctx.transform(1, skewY, 0, 1, 0, 0);
    ctx.scale(sc, sc);
    ctx.translate(-PHONE_W / 2, -PHONE_H / 2);

    // Pre-rendered chassis + ground shadow crossfade
    const chW = PHONE_W + CHASSIS_PAD * 2;
    const chH = PHONE_H + CHASSIS_PAD * 2;
    if (darkMix < 0.999) {
      ctx.globalAlpha = phoneOp * (1 - darkMix);
      ctx.drawImage(cache.chassisLight, -CHASSIS_PAD, -CHASSIS_PAD, chW, chH);
    }
    if (darkMix > 0.001) {
      ctx.globalAlpha = phoneOp * darkMix;
      ctx.drawImage(cache.chassisDark, -CHASSIS_PAD, -CHASSIS_PAD, chW, chH);
    }
    ctx.globalAlpha = phoneOp;

    // Clipped OLED screen area
    ctx.save();
    drawRoundRect(ctx, 12, 12, SCREEN_W, SCREEN_H, 39);
    ctx.clip();
    ctx.translate(12, 12);

    const ecHighlight =
      elapsedMs >= t.eclipseStart && elapsedMs < eclipseClickTime + 280
        ? clamp01(segProgress(elapsedMs, t.eclipseStart + 600, t.eclipseStart + 1300)) *
          (1 - segProgress(elapsedMs, eclipseClickTime, eclipseClickTime + 280))
        : 0;

    const screenState = {
      eclipseProgress,
      eclipseHighlight: ecHighlight,
      darkMix,
      unitSelP,
      slotSelP,
      confirmP,
      confettiP,
      timerSeconds,
      addonP,
      billingMix,
      cancelP,
    };

    // Smooth 0.4s overlapping eased cross-slide screen transitions (zero hard cuts!)
    if (prevScreen && screenBlend < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - screenBlend;
      ctx.translate(-screenBlend * 42, 0);
      drawActiveScreenFast(ctx, cache, prevScreen, screenState);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = screenBlend;
      ctx.translate((1 - screenBlend) * 42, 0);
      drawActiveScreenFast(ctx, cache, currentScreen, screenState);
      ctx.restore();
    } else {
      drawActiveScreenFast(ctx, cache, currentScreen, screenState);
    }

    // Pre-baked Dynamic Island, status bar & home gesture pill (zero per-frame text/vector churn!)
    if (darkMix < 0.999) {
      ctx.globalAlpha = phoneOp * (1 - darkMix);
      ctx.drawImage(cache.statusBarLight, 0, 0, SCREEN_W, SCREEN_H);
    }
    if (darkMix > 0.001) {
      ctx.globalAlpha = phoneOp * darkMix;
      ctx.drawImage(cache.statusBarDark, 0, 0, SCREEN_W, SCREEN_H);
    }
    ctx.globalAlpha = phoneOp;

    ctx.restore(); // end screen clip

    // Exploded floating white-backed QR bitmap (Scene 3 — zero per-frame shadowBlur!)
    if (qrExplodeP > 0.02) {
      const addonApplied = addonP > 0.25;
      ctx.save();
      ctx.globalAlpha = clamp01(qrExplodeP * 1.4);
      ctx.translate(226 + lerp(0, 26, qrExplodeP), 358 + lerp(0, -18, qrExplodeP));
      ctx.scale(lerp(0.86, 1.22, qrExplodeP), lerp(0.86, 1.22, qrExplodeP));
      ctx.drawImage(cache.qrFloatShadow, -80, -82, 160, 174);
      ctx.drawImage(addonApplied ? cache.qrPosFloatAddon : cache.qrPosFloatBase, -50, -52, 100, 114);
      ctx.restore();
    }

    // Floating Android Push Notification card (Scene 4 — PS5 Bay 02, gentle spring!)
    const pushEnter = springOut(segProgress(elapsedMs, t.pushStart + 320, t.pushStart + 1060), 1.32);
    const pushExit = easeInOutQuart(segProgress(elapsedMs, t.pushEnd - 560, t.pushEnd));
    const pushOp =
      elapsedMs >= t.pushStart && elapsedMs <= t.pushEnd
        ? clamp01(pushEnter * 1.45) * (1 - pushExit)
        : 0;
    if (pushOp > 0.01) {
      const bellAngle =
        elapsedMs >= t.pushStart + 550 && elapsedMs < t.pushStart + 1900
          ? Math.sin((elapsedMs - (t.pushStart + 550)) * 0.032) *
            0.3 *
            (1 - segProgress(elapsedMs, t.pushStart + 1200, t.pushStart + 1900))
          : 0;
      ctx.save();
      ctx.globalAlpha = pushOp;
      ctx.translate(PHONE_W / 2, -26 + lerp(-52, 0, pushEnter));
      ctx.scale(lerp(0.9, 1.04, pushEnter), lerp(0.9, 1.04, pushEnter));
      ctx.drawImage(cache.pushCardShadow, -210, -70, 420, 140);

      drawRoundRect(ctx, -172, -32, 344, 64, 18);
      ctx.fillStyle = 'rgba(20, 25, 35, 0.96)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      drawRoundRect(ctx, -158, -18, 36, 36, 11);
      ctx.fillStyle = '#FF5A1F';
      ctx.fill();

      ctx.save();
      ctx.translate(-140, 0);
      ctx.rotate(bellAngle);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 5.5, Math.PI, 0);
      ctx.lineTo(7, 6);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 11px ${SANS}`;
      ctx.fillText(pack.pushTitle, -110, -7);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `500 10px ${SANS}`;
      ctx.fillText(pack.pushBody, -110, 11);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.font = `600 9px ${SANS}`;
      ctx.fillText(pack.pushTime, 158, -7);
      ctx.restore();
    }

    // Animated Glass Tap Cursor + Ripple
    // FIX 4: Ripple locked right over the center/right side of Eclipse toggle pill (260, 63)
    let curVis = false;
    let curX = 155;
    let curY = 320;
    let curPress = 0;
    let curRipple = 0;

    const driveTap = (
      steps: Array<{ at: number; x: number; y: number }>,
      ws: number,
      we: number
    ) => {
      if (elapsedMs < ws || elapsedMs > we) return;
      curVis = true;
      let px = 240;
      let py = 520;
      let pa = ws;
      for (const s of steps) {
        if (elapsedMs <= s.at) {
          const mp = easeInOutCubic(segProgress(elapsedMs, pa, s.at));
          curX = lerp(px, s.x, mp);
          curY = lerp(py, s.y, mp) + Math.sin(mp * Math.PI) * -18;
          return;
        }
        if (elapsedMs <= s.at + 450) {
          curX = s.x;
          curY = s.y;
          const tp = segProgress(elapsedMs, s.at, s.at + 180);
          const rp = segProgress(elapsedMs, s.at + 180, s.at + 400);
          curPress = elapsedMs < s.at + 180 ? tp : 1 - rp;
          curRipple = segProgress(elapsedMs, s.at + 30, s.at + 450);
          return;
        }
        px = s.x;
        py = s.y;
        pa = s.at + 380;
      }
      const last = steps[steps.length - 1];
      curX = last.x;
      curY = last.y;
    };

    let isEclipseTap = false;
    if (currentScreen === 'booking' && elapsedMs >= t.bookStart && elapsedMs < t.posStart) {
      driveTap(
        [
          { at: t.bookStart + 1000, x: 88, y: 205 },
          { at: t.bookStart + 2250, x: 132, y: 356 },
          { at: t.bookStart + 3600, x: 233, y: 437 },
        ],
        t.bookStart + 450,
        t.bookStart + 4400
      );
    } else if (currentScreen === 'pos' && elapsedMs >= t.posStart && elapsedMs < t.pushStart) {
      const addonTapX = 12 + 22 + pack.activeAddonIndex * 82 + 39;
      driveTap([{ at: t.posStart + 2200, x: addonTapX, y: 248 }], t.posStart + 1350, t.posStart + 3100);
    } else if (t.plansStart > 0 && currentScreen === 'storefront' && elapsedMs >= t.plansStart && elapsedMs < t.syncStart) {
      driveTap(
        [
          { at: t.plansStart + 2000, x: 218, y: 146 },
          { at: t.plansStart + 5100, x: 92, y: 146 },
        ],
        t.plansStart + 1150,
        t.plansStart + 6200
      );
    } else if (t.syncStart > 0 && currentScreen === 'passSync' && elapsedMs >= t.syncStart && elapsedMs < t.eclipseStart) {
      driveTap([{ at: t.syncStart + 2900, x: 238, y: 143 }], t.syncStart + 1900, t.syncStart + 3750);
    } else if (elapsedMs >= t.eclipseStart && elapsedMs < t.endStart) {
      isEclipseTap = true;
      driveTap(
        [{ at: eclipseClickTime, x: 260, y: 63 }], // Locked dead-center on Frosted Glass Eclipse toggle pill!
        t.eclipseStart + 900,
        eclipseClickTime + 550
      );
    }

    if (curVis) {
      if (curRipple > 0 && curRipple < 1) {
        ctx.beginPath();
        ctx.arc(curX, curY, lerp(11, isEclipseTap ? 38 : 44, curRipple), 0, Math.PI * 2);
        ctx.strokeStyle = isEclipseTap
          ? `rgba(245, 210, 140, ${(1 - curRipple) * 0.88})`
          : `rgba(255, 90, 31, ${(1 - curRipple) * 0.7})`;
        ctx.lineWidth = isEclipseTap ? 2.4 : 2.2;
        ctx.stroke();
      }
      const rScale = lerp(1, 0.78, curPress);
      ctx.beginPath();
      ctx.arc(curX, curY, 16 * rScale, 0, Math.PI * 2);
      ctx.fillStyle = isEclipseTap ? 'rgba(245, 210, 140, 0.28)' : 'rgba(255, 255, 255, 0.36)';
      ctx.fill();
      ctx.strokeStyle = isEclipseTap ? 'rgba(245, 210, 140, 0.92)' : 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(curX, curY, 4, 0, Math.PI * 2);
      ctx.fillStyle =
        curPress > 0.25
          ? isEclipseTap
            ? '#C9924A'
            : '#FF5A1F'
          : 'rgba(24, 29, 39, 0.75)';
      ctx.fill();
    }

    ctx.restore(); // end phone chassis transform
  }

  // 6. END CARD (Reels-safe margins, zero shadowBlur!)
  if (elapsedMs >= t.endStart) {
    const rev = easeOutQuint(segProgress(elapsedMs, t.endStart + 600, t.endStart + 1550));
    ctx.save();
    ctx.globalAlpha = rev;

    if (is916) {
      const cardW = 394;
      const cardH = 266;
      const cardX = (stageW - cardW) / 2;
      const cardY = stageH - 188 - cardH + lerp(28, 0, rev);

      ctx.drawImage(cache.endCard916Shadow, cardX - 38, cardY - 38, cardW + 76, cardH + 76);
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 26);
      ctx.fillStyle = 'rgba(14, 18, 26, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      drawNovaBookMarkCached(ctx, cx - 64, cardY + 28, 30, false);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F2F4F8';
      ctx.font = `800 20px ${SANS}`;
      ctx.fillText('NovaBook', cx - 26, cardY + 44);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#F2F4F8';
      ctx.font = `800 19.5px ${SANS}`;
      ctx.fillText('Your booking & counter system.', cx, cardY + 94);
      ctx.fillStyle = '#FF5A1F';
      ctx.fillText('Live in minutes.', cx, cardY + 120);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `600 10.5px ${SANS}`;
      ctx.fillText('Monthly Rent  ·  One-Time Buy  ·  Free Live Demo', cx, cardY + 154);

      ctx.drawImage(cache.endCtaShadow, cx - 142, cardY + 162, 284, 72);
      drawRoundRect(ctx, cx - 122, cardY + 174, 244, 44, 22);
      ctx.fillStyle = '#FF5A1F';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 13.5px ${SANS}`;
      ctx.fillText('novabook-psi.vercel.app  →', cx, cardY + 196.5);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 10.5px ${SANS}`;
      ctx.fillText('Built by NovaForge Studios', cx, cardY + 242);
    } else {
      const lx = 74;
      const ly = cy - 130 + lerp(22, 0, rev);

      drawNovaBookMarkCached(ctx, lx, ly, 40, false);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F2F4F8';
      ctx.font = `800 28px ${SANS}`;
      ctx.fillText('NovaBook', lx + 54, ly + 22);

      ctx.fillStyle = '#F2F4F8';
      ctx.font = `800 46px ${SANS}`;
      ctx.fillText('Your booking & counter', lx, ly + 96);
      ctx.fillText('system. ', lx, ly + 146);
      ctx.fillStyle = '#FF5A1F';
      ctx.fillText('Live in minutes.', lx + cache.endSysWidth169, ly + 146);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `600 16px ${SANS}`;
      ctx.fillText('Monthly Rent  ·  One-Time Buy  ·  Free Live Demo', lx, ly + 190);

      ctx.drawImage(cache.endCtaShadow, lx - 22, ly + 198, 334, 96);
      drawRoundRect(ctx, lx, ly + 216, 290, 52, 26);
      ctx.fillStyle = '#FF5A1F';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 16px ${SANS}`;
      ctx.fillText('novabook-psi.vercel.app  →', lx + 145, ly + 242.5);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 12.5px ${SANS}`;
      ctx.fillText(`Built by NovaForge Studios  ·  ${pack.endCardTag}`, lx, ly + 296);
    }

    ctx.restore();
  }

  ctx.restore(); // end viewport scale
}
