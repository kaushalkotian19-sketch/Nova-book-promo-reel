import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { StudioFormat, StudioPreset, VerticalPackId } from '../data/promoConfig';
import { PromoBitmapCache, createPromoCache } from '../export/promoCache';
import { renderPromoFrameCached } from '../export/renderPromoFrame';

export interface CanvasStageHandle {
  drawFrame: (elapsedMs: number) => number;
}

interface CanvasStageProps {
  format: StudioFormat;
  preset: StudioPreset;
  packId: VerticalPackId;
  initialElapsedMs: number;
  getElapsedMs: () => number;
  safeZone: boolean;
  recordMode: boolean;
  stageWidthPx: number;
  stageHeightPx: number;
}

/**
 * Single unified pure-JS <canvas> stage (replaces heavy HTML/CSS preserve-3d / backdrop-filter stage).
 * Internal buffer strictly locked to dpr = 1:
 *   - 9:16  => 540 x 960
 *   - 16:9  => 960 x 540
 * CSS scales the canvas crisply inside the viewport while every frame draws in <6ms on mobile.
 */
export const CanvasStage = React.forwardRef<CanvasStageHandle, CanvasStageProps>(
  (
    {
      format,
      preset,
      packId,
      initialElapsedMs,
      getElapsedMs,
      safeZone,
      recordMode,
      stageWidthPx,
      stageHeightPx,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const cacheRef = useRef<PromoBitmapCache | null>(null);

    // Strictly cap live preview internal buffer to 540x960 (9:16) or 960x540 (16:9) @ dpr = 1
    const bufW = format === '9:16' ? 540 : 960;
    const bufH = format === '9:16' ? 960 : 540;

    useImperativeHandle(
      ref,
      () => ({
        drawFrame: (elapsedMs: number) => {
          const ctx = ctxRef.current;
          const cache = cacheRef.current;
          if (!ctx || !cache) return 0;
          const t0 = performance.now();
          renderPromoFrameCached(ctx, elapsedMs, cache);
          return performance.now() - t0;
        },
      }),
      []
    );

    // Pre-bake offscreen bitmap cache ONCE per (format, preset, packId) change
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = bufW;
      canvas.height = bufH;

      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!ctx) return;
      ctxRef.current = ctx;

      let alive = true;
      const rebuildAndDraw = () => {
        if (!alive) return;
        const nextCache = createPromoCache(format, preset, packId, bufW, bufH);
        cacheRef.current = nextCache;
        const ms = getElapsedMs();
        renderPromoFrameCached(ctx, Number.isFinite(ms) ? ms : initialElapsedMs, nextCache);
      };

      rebuildAndDraw();

      // Re-bake once after custom webfonts settle so kinetic headlines & UI cards match crisp typography
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!alive) return;
          rebuildAndDraw();
        });
      }

      return () => {
        alive = false;
      };
    }, [format, preset, packId, bufW, bufH, getElapsedMs, initialElapsedMs]);

    return (
      <div
        className="relative select-none overflow-hidden"
        style={{
          width: `${Math.round(stageWidthPx)}px`,
          height: `${Math.round(stageHeightPx)}px`,
          borderRadius: recordMode ? 0 : 20,
          boxShadow: recordMode ? 'none' : '0 24px 64px rgba(0, 0, 0, 0.52)',
          backgroundColor: '#0B0E14',
        }}
      >
        <canvas
          ref={canvasRef}
          width={bufW}
          height={bufH}
          className="block w-full h-full"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            transform: 'translateZ(0)',
          }}
        />

        {/* Lightweight Reels Safe-Zone Guide (zero backdrop-filter, auto-hidden in Record Mode) */}
        {safeZone && !recordMode && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {format === '9:16' ? (
              <>
                <div
                  className="absolute inset-x-0 top-0 border-b border-dashed border-sky-400/55 flex items-end justify-center pb-1"
                  style={{ height: '14%', backgroundColor: 'rgba(14, 165, 233, 0.08)' }}
                >
                  <span className="text-[9px] font-bold text-sky-200/80 uppercase tracking-wider">
                    Top UI ~14%
                  </span>
                </div>
                <div
                  className="absolute inset-x-0 bottom-0 border-t border-dashed border-sky-400/55 flex items-start justify-center pt-1"
                  style={{ height: '22%', backgroundColor: 'rgba(14, 165, 233, 0.08)' }}
                >
                  <span className="text-[9px] font-bold text-sky-200/80 uppercase tracking-wider">
                    Captions ~22%
                  </span>
                </div>
                <div
                  className="absolute right-0 border-l border-dashed border-sky-400/55 flex items-center justify-center"
                  style={{
                    top: '42%',
                    height: '36%',
                    width: '15%',
                    backgroundColor: 'rgba(14, 165, 233, 0.08)',
                  }}
                >
                  <span
                    className="text-[8px] font-bold text-sky-200/80 uppercase tracking-wider"
                    style={{ writingMode: 'vertical-rl' }}
                  >
                    Actions
                  </span>
                </div>
              </>
            ) : (
              <div
                className="absolute border border-dashed border-sky-400/50 rounded-md"
                style={{ inset: '6% 5%' }}
              />
            )}
          </div>
        )}
      </div>
    );
  }
);

CanvasStage.displayName = 'CanvasStage';
