/**
 * Deterministic pure-canvas QR matrix generator (matches QrMatrix.tsx).
 * Always rendered onto a pure #FFFFFF backing card so it stays crisp in dark mode.
 */

const qrCache = new Map<string, boolean[][]>();

export function buildQrGrid(seed: string): boolean[][] {
  const cached = qrCache.get(seed);
  if (cached) return cached;

  const N = 21;
  const grid: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  for (let i = 8; i < N - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  const isReserved = (r: number, c: number) => {
    if (r < 8 && c < 8) return true;
    if (r < 8 && c >= N - 8) return true;
    if (r >= N - 8 && c < 8) return true;
    if (r === 6 || c === 6) return true;
    return false;
  };

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (isReserved(r, c)) continue;
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r][c] = Math.abs(h) % 100 < 52;
    }
  }

  qrCache.set(seed, grid);
  return grid;
}

/** Safe rounded rectangle helper compatible with all mobile WebViews. */
export function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawQrCardOnCanvas(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    size: number;
    seed: string;
    pad?: number;
    caption?: string;
    voided?: boolean;
    shadowAlpha?: number;
    borderColor?: string;
  }
): void {
  const {
    x,
    y,
    size,
    seed,
    pad = 8,
    caption,
    voided = false,
    shadowAlpha = 0.16,
    borderColor,
  } = opts;
  const captionH = caption ? 14 : 0;
  const cardW = size + pad * 2;
  const cardH = size + pad * 2 + captionH;

  ctx.save();
  if (shadowAlpha > 0) {
    ctx.shadowColor = `rgba(15, 23, 42, ${shadowAlpha})`;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
  }
  drawRoundRect(ctx, x, y, cardW, cardH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  if (borderColor) {
    ctx.save();
    drawRoundRect(ctx, x, y, cardW, cardH, 12);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  const grid = buildQrGrid(seed);
  const N = grid.length;
  const cell = size / N;

  ctx.save();
  ctx.globalAlpha = voided ? 0.2 : 1;
  ctx.fillStyle = '#111827';
  const gx = x + pad;
  const gy = y + pad;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (grid[r][c]) {
        ctx.fillRect(
          gx + c * cell,
          gy + r * cell,
          Math.ceil(cell + 0.08),
          Math.ceil(cell + 0.08)
        );
      }
    }
  }
  ctx.restore();

  if (voided) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    drawRoundRect(ctx, x + 2, y + 2, cardW - 4, cardH - 4, 10);
    ctx.fill();

    ctx.translate(x + cardW / 2, y + size / 2 + pad);
    ctx.rotate(-0.17);
    ctx.shadowColor = 'rgba(220, 38, 38, 0.42)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    drawRoundRect(ctx, -38, -15, 76, 30, 6);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 8.5px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VOID /', 0, -4.5);
    ctx.fillText('CANCELLED', 0, 5.5);
    ctx.restore();
  }

  if (caption) {
    ctx.save();
    ctx.fillStyle = '#64748B';
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, x + cardW / 2, y + pad + size + 8.5);
    ctx.restore();
  }
}
