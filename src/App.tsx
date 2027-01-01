import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StudioFormat,
  StudioPreset,
  VerticalPackId,
  formatScrubTime,
  getActiveBeat,
  getTotalDurationMs,
} from './data/promoConfig';
import { promoSfx } from './audio/promoSfx';
import { CanvasStage, CanvasStageHandle } from './components/CanvasStage';
import { ControlDomRefs, FloatingControls } from './components/FloatingControls';
import { ExportModal } from './components/ExportModal';
import {
  ExportController,
  ExportDomRefs,
  ExportQuality,
  ExportResult,
  startCanvasVideoExport,
} from './export/videoExporter';

interface SfxCue {
  id: string;
  atMs: number;
  play: () => void;
}

const INITIAL_PREVIEW_MS = 4800;

export default function App() {
  const [format, setFormat] = useState<StudioFormat>('9:16');
  const [preset, setPreset] = useState<StudioPreset>('35s');
  const [packId, setPackId] = useState<VerticalPackId>('gaming');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [safeZone, setSafeZone] = useState<boolean>(false);
  const [countdownEnabled, setCountdownEnabled] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recordMode, setRecordMode] = useState<boolean>(false);
  const [recordToast, setRecordToast] = useState<boolean>(false);
  const [exportQuality, setExportQuality] = useState<ExportQuality>('720p');
  const [exportPhase, setExportPhase] = useState<'idle' | 'exporting' | 'result'>('idle');
  const [exportFormatLabel, setExportFormatLabel] = useState<'MP4' | 'WebM'>('MP4');
  const [isFallbackActive, setIsFallbackActive] = useState<boolean>(false);
  const [fallbackReason, setFallbackReason] = useState<string | undefined>(undefined);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [monitorMuted, setMonitorMuted] = useState<boolean>(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  // Master clock lives strictly outside React state -> ZERO setState inside rAF!
  const elapsedRef = useRef<number>(INITIAL_PREVIEW_MS);
  const stageRef = useRef<CanvasStageHandle | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const firedCuesRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const exportControllerRef = useRef<ExportController | null>(null);
  const exportResultUrlRef = useRef<string | null>(null);

  const controlDomRefs = useRef<ControlDomRefs>({
    scrubber: null,
    timeText: null,
    beatText: null,
    liveFpsText: null,
  });

  const exportDomRefs = useRef<ExportDomRefs>({
    progressBar: null,
    progressText: null,
    progressPct: null,
    healthText: null,
    healthWarn: null,
  });

  const totalMs = getTotalDurationMs(preset);

  const getElapsedMs = useCallback(() => elapsedRef.current, []);

  // Direct DOM updater for scrubber, time readout, beat label, and live FPS (zero React re-renders!)
  const syncControlDom = useCallback(
    (ms: number, liveFps?: number, avgFrameMs?: number) => {
      const refs = controlDomRefs.current;
      if (refs.scrubber) {
        refs.scrubber.value = String(Math.min(ms, totalMs));
      }
      if (refs.timeText) {
        refs.timeText.textContent = `${formatScrubTime(ms)} / ${formatScrubTime(totalMs)}`;
      }
      if (refs.beatText) {
        refs.beatText.textContent = getActiveBeat(preset, ms).label;
      }
      if (refs.liveFpsText && typeof liveFps === 'number' && Number.isFinite(liveFps)) {
        const msStr =
          typeof avgFrameMs === 'number' && Number.isFinite(avgFrameMs)
            ? ` · ${avgFrameMs.toFixed(1)} ms/frame`
            : '';
        refs.liveFpsText.textContent = `Live: ${liveFps} fps${msStr}`;
      }
    },
    [preset, totalMs]
  );

  // Sync control bar labels when preset switches
  useEffect(() => {
    syncControlDom(elapsedRef.current, 60, 0);
  }, [preset, totalMs, syncControlDom]);

  useEffect(() => {
    promoSfx.enabled = sfxEnabled;
  }, [sfxEnabled]);

  useEffect(() => {
    const onResize = () => setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Fit single canvas crisply inside the viewport while preserving exact 9:16 or 16:9 aspect
  const stageSize = useMemo(() => {
    const aspect = format === '9:16' ? 9 / 16 : 16 / 9;
    const padX = recordMode ? 0 : 28;
    const padY = recordMode ? 0 : isPlaying ? 24 : 140;
    const availW = Math.max(220, viewportSize.w - padX);
    const availH = Math.max(220, viewportSize.h - padY);
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    return { w, h };
  }, [format, viewportSize, recordMode, isPlaying]);

  // Deterministic SFX cues aligned with timeline choreography
  const sfxCues = useMemo<SfxCue[]>(() => {
    const bookStart = 3500;
    const posStart = preset === '35s' ? 10000 : 10500;
    const pushStart = preset === '35s' ? 17500 : 18500;
    const plansStart = preset === '55s' ? 23500 : -1;
    const syncStart = preset === '55s' ? 31500 : -1;
    const eclipseStart = preset === '35s' ? 22000 : 40000;
    const endStart = preset === '35s' ? 28500 : 47500;

    const list: SfxCue[] = [
      { id: 'whoosh-enter', atMs: 2180, play: () => promoSfx.playWhoosh(0.55) },
      { id: 'tap-unit', atMs: bookStart + 1020, play: () => promoSfx.playTap() },
      { id: 'tap-slot', atMs: bookStart + 2270, play: () => promoSfx.playTap() },
      { id: 'tap-confirm', atMs: bookStart + 3620, play: () => promoSfx.playTap() },
      { id: 'confirm-chime', atMs: bookStart + 3720, play: () => promoSfx.playConfirmChime() },
      { id: 'whoosh-pos', atMs: posStart + 40, play: () => promoSfx.playWhoosh(0.46) },
      { id: 'tap-addon', atMs: posStart + 2220, play: () => promoSfx.playTap() },
      { id: 'whoosh-qr', atMs: posStart + 3680, play: () => promoSfx.playWhoosh(0.38) },
      { id: 'whoosh-push', atMs: pushStart + 40, play: () => promoSfx.playWhoosh(0.4) },
      { id: 'push-ding', atMs: pushStart + 520, play: () => promoSfx.playPushDing() },
      { id: 'whoosh-eclipse', atMs: eclipseStart + 60, play: () => promoSfx.playWhoosh(0.52) },
      { id: 'tap-eclipse', atMs: eclipseStart + 1850, play: () => promoSfx.playTap() },
      { id: 'eclipse-swell', atMs: eclipseStart + 2450, play: () => promoSfx.playEclipseSwell() },
      { id: 'whoosh-end', atMs: endStart + 40, play: () => promoSfx.playWhoosh(0.48) },
    ];

    if (plansStart > 0) {
      list.push(
        { id: 'whoosh-plans', atMs: plansStart + 40, play: () => promoSfx.playWhoosh(0.4) },
        { id: 'tap-onetime', atMs: plansStart + 2020, play: () => promoSfx.playTap() },
        { id: 'tap-monthly', atMs: plansStart + 5120, play: () => promoSfx.playTap() }
      );
    }
    if (syncStart > 0) {
      list.push(
        { id: 'whoosh-sync', atMs: syncStart + 40, play: () => promoSfx.playWhoosh(0.42) },
        { id: 'tap-cancel', atMs: syncStart + 2920, play: () => promoSfx.playTap() }
      );
    }
    return list;
  }, [preset]);

  const syncFiredCuesToTime = useCallback(
    (ms: number) => {
      const next = new Set<string>();
      for (const c of sfxCues) {
        if (c.atMs <= ms) next.add(c.id);
      }
      firedCuesRef.current = next;
    },
    [sfxCues]
  );

  // Ultra-fast rAF master clock: draws directly to <canvas> with ZERO React setState calls!
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameRef.current = performance.now();
    let lastDomSync = performance.now();
    let frameCounter = 0;
    let drawMsSum = 0;
    let fpsWindowStart = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastFrameRef.current));
      lastFrameRef.current = now;

      const prevMs = elapsedRef.current;
      const nextMs = Math.min(totalMs, prevMs + dt);
      elapsedRef.current = nextMs;

      // Render straight onto the 540x960 / 960x540 pure-JS <canvas>
      const drawMs = stageRef.current?.drawFrame(nextMs) ?? 0;
      drawMsSum += drawMs;
      frameCounter++;

      // Fire one-shot Web Audio SFX cues crossed during this frame
      for (let i = 0; i < sfxCues.length; i++) {
        const cue = sfxCues[i];
        if (!firedCuesRef.current.has(cue.id) && cue.atMs > prevMs && cue.atMs <= nextMs) {
          firedCuesRef.current.add(cue.id);
          cue.play();
        }
      }

      // Throttle direct DOM updates to ~5 updates/sec (zero React re-renders!)
      if (now - lastDomSync >= 200 || nextMs >= totalMs) {
        const elapsedWinSec = Math.max(0.05, (now - fpsWindowStart) / 1000);
        const measuredFps = Math.min(120, Math.round(frameCounter / elapsedWinSec));
        const avgDrawMs = frameCounter > 0 ? drawMsSum / frameCounter : 0;
        syncControlDom(nextMs, measuredFps, avgDrawMs);
        lastDomSync = now;
        if (now - fpsWindowStart >= 600) {
          frameCounter = 0;
          drawMsSum = 0;
          fpsWindowStart = now;
        }
      }

      if (nextMs >= totalMs) {
        setIsPlaying(false);
        rafRef.current = null;
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, totalMs, sfxCues, syncControlDom]);

  // 3-2-1 Countdown sequence
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      promoSfx.playCountdownTick(true);
      setCountdown(null);
      setIsPlaying(true);
      return;
    }
    promoSfx.playCountdownTick(false);
    const id = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 750);
    return () => window.clearTimeout(id);
  }, [countdown]);

  const showBriefRecordToast = useCallback(() => {
    setRecordToast(true);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setRecordToast(false), 1800);
  }, []);

  const handleTogglePlay = useCallback(() => {
    promoSfx.unlock();
    if (isPlaying || countdown !== null) {
      setIsPlaying(false);
      setCountdown(null);
      syncControlDom(elapsedRef.current);
      return;
    }
    const startingFresh =
      elapsedRef.current >= totalMs - 80 || elapsedRef.current === INITIAL_PREVIEW_MS;
    const startMs = startingFresh ? 0 : elapsedRef.current;
    if (startingFresh) {
      elapsedRef.current = 0;
      stageRef.current?.drawFrame(0);
      syncControlDom(0);
    }
    syncFiredCuesToTime(startMs);
    if (countdownEnabled) {
      setCountdown(3);
    } else {
      setIsPlaying(true);
    }
  }, [isPlaying, countdown, totalMs, countdownEnabled, syncFiredCuesToTime, syncControlDom]);

  const handleRestart = useCallback(() => {
    promoSfx.unlock();
    setIsPlaying(false);
    setCountdown(null);
    elapsedRef.current = 0;
    firedCuesRef.current = new Set();
    stageRef.current?.drawFrame(0);
    syncControlDom(0);
  }, [syncControlDom]);

  const handleScrub = useCallback(
    (ms: number) => {
      setIsPlaying(false);
      setCountdown(null);
      elapsedRef.current = ms;
      stageRef.current?.drawFrame(ms);
      syncControlDom(ms);
      syncFiredCuesToTime(ms);
    },
    [syncFiredCuesToTime, syncControlDom]
  );

  const handlePresetChange = useCallback(
    (p: StudioPreset) => {
      setPreset(p);
      setIsPlaying(false);
      setCountdown(null);
      elapsedRef.current = 0;
      firedCuesRef.current = new Set();
    },
    []
  );

  const handleToggleRecordMode = useCallback(() => {
    setRecordMode((prev) => {
      const next = !prev;
      if (next) showBriefRecordToast();
      return next;
    });
  }, [showBriefRecordToast]);

  const showExportError = useCallback((msg: string) => {
    setExportError(msg);
    if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => setExportError(null), 5500);
  }, []);

  const revokeOldExportUrl = useCallback(() => {
    if (exportResultUrlRef.current) {
      URL.revokeObjectURL(exportResultUrlRef.current);
      exportResultUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      exportControllerRef.current?.cancel();
      if (exportResultUrlRef.current) {
        URL.revokeObjectURL(exportResultUrlRef.current);
      }
      if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleToggleMonitorMute = useCallback(() => {
    setMonitorMuted((prev) => {
      const next = !prev;
      promoSfx.setMonitorMuted(next);
      return next;
    });
  }, []);

  const handleStartExport = useCallback(() => {
    promoSfx.unlock();
    promoSfx.setMonitorMuted(monitorMuted);

    setIsPlaying(false);
    setCountdown(null);
    setRecordMode(false);
    setExportError(null);
    revokeOldExportUrl();
    setExportResult(null);
    setIsFallbackActive(false);
    setFallbackReason(undefined);
    setExportFormatLabel('MP4');
    setExportPhase('exporting');

    // Launch capture once ExportModal mounts its <canvas> & DOM refs
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const canvas = exportCanvasRef.current;
        if (!canvas) {
          setExportPhase('idle');
          showExportError('Export canvas failed to initialize. Please try again.');
          return;
        }
        exportControllerRef.current = startCanvasVideoExport({
          canvas,
          format,
          preset,
          packId,
          quality: exportQuality,
          includeSfx: sfxEnabled,
          domRefs: exportDomRefs.current,
          onEngineResolved: ({ formatLabel, isFallback, reason }) => {
            setExportFormatLabel(formatLabel);
            setIsFallbackActive(isFallback);
            setFallbackReason(reason);
          },
          onComplete: (result) => {
            exportControllerRef.current = null;
            exportResultUrlRef.current = result.url;
            setExportResult(result);
            setExportPhase('result');

            // Auto-trigger download once if browser allows it
            try {
              const a = document.createElement('a');
              a.href = result.url;
              a.download = result.filename;
              a.style.display = 'none';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            } catch {
              // User can always tap "Save to Phone"
            }
          },
          onError: (msg) => {
            exportControllerRef.current = null;
            setExportPhase('idle');
            showExportError(msg);
          },
          onCancel: () => {
            exportControllerRef.current = null;
            setExportPhase('idle');
          },
        });
      });
    });
  }, [format, preset, packId, exportQuality, sfxEnabled, monitorMuted, revokeOldExportUrl, showExportError]);

  const handleCancelExport = useCallback(() => {
    exportControllerRef.current?.cancel();
    exportControllerRef.current = null;
    setExportPhase('idle');
  }, []);

  const handleCloseExportModal = useCallback(() => {
    revokeOldExportUrl();
    setExportResult(null);
    setExportPhase('idle');
  }, [revokeOldExportUrl]);

  // Keyboard shortcuts: Space = Play/Pause, H = Record Mode, R = Restart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (exportPhase !== 'idle') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleToggleRecordMode();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleToggleRecordMode, handleRestart, exportPhase]);

  const controlsHidden = recordMode || isPlaying || countdown !== null || exportPhase !== 'idle';

  return (
    <main
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{
        background: recordMode
          ? '#0B0E14'
          : 'radial-gradient(circle at 50% 24%, #1B2230 0%, #0E1219 68%, #090C11 100%)',
      }}
      onClick={() => {
        if (isPlaying && !recordMode) {
          setIsPlaying(false);
          syncControlDom(elapsedRef.current);
        }
      }}
    >
      {/* Subtle studio header label (hidden during Record Mode / Play) */}
      {!controlsHidden && (
        <div className="fixed top-4 left-5 z-40 pointer-events-none flex items-center gap-2.5 text-white/75">
          <span
            className="w-5 h-5 rounded-[6px] grid place-items-center shrink-0"
            style={{ backgroundColor: '#FF5A1F' }}
          >
            <span className="w-2 h-2 rounded-full bg-[#EEF2F6]" />
          </span>
          <span className="text-[12px] font-bold tracking-tight">
            NovaBook 60fps Promo Studio
          </span>
          <span className="hidden sm:inline text-[11px] text-white/40 font-medium">
            · Local Mock Mode · Press H to Record
          </span>
        </div>
      )}

      {/* Subtle corner badge when playing outside Record Mode */}
      {isPlaying && !recordMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsPlaying(false);
            syncControlDom(elapsedRef.current);
          }}
          className="fixed top-4 right-4 z-50 px-3 py-1.5 rounded-full text-[11px] font-bold text-white/80 hover:text-white cursor-pointer transition-opacity opacity-50 hover:opacity-100"
          style={{
            background: 'rgba(15, 19, 28, 0.78)',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          Pause (Space)
        </button>
      )}

      {/* Single Unified Pure-JS <canvas> Stage (540x960 / 960x540 @ dpr = 1) */}
      <div className="relative flex items-center justify-center">
        <CanvasStage
          ref={stageRef}
          format={format}
          preset={preset}
          packId={packId}
          initialElapsedMs={INITIAL_PREVIEW_MS}
          getElapsedMs={getElapsedMs}
          safeZone={safeZone}
          recordMode={recordMode}
          stageWidthPx={stageSize.w}
          stageHeightPx={stageSize.h}
        />
      </div>

      {/* 3-2-1 Countdown Overlay */}
      {countdown !== null && countdown > 0 && (
        <div
          aria-live="assertive"
          className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          style={{ backgroundColor: 'rgba(11, 14, 20, 0.36)' }}
        >
          <div
            key={countdown}
            className="text-white font-extrabold nb-tabular"
            style={{
              fontSize: 120,
              letterSpacing: '-0.05em',
              textShadow: '0 14px 42px rgba(0, 0, 0, 0.5)',
            }}
          >
            {countdown}
          </div>
        </div>
      )}

      {/* Brief Record Mode Toast (auto-vanishes) */}
      {recordToast && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-[12px] font-bold text-white pointer-events-none"
          style={{
            background: 'rgba(15, 19, 28, 0.92)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
          }}
        >
          Record Mode On · Press H to show controls
        </div>
      )}

      {/* Export Error Toast */}
      {exportError && (
        <div
          role="alert"
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[90] max-w-[92vw] px-4 py-2.5 rounded-[14px] text-[12px] font-bold text-red-100 text-center"
          style={{
            background: 'rgba(127, 29, 29, 0.94)',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
          }}
        >
          {exportError}
        </div>
      )}

      {/* Floating Studio Controls Pill */}
      <FloatingControls
        format={format}
        onFormatChange={setFormat}
        preset={preset}
        onPresetChange={handlePresetChange}
        packId={packId}
        onPackChange={setPackId}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        initialElapsedMs={INITIAL_PREVIEW_MS}
        onScrub={handleScrub}
        controlDomRefs={controlDomRefs}
        sfxEnabled={sfxEnabled}
        onToggleSfx={() => setSfxEnabled((s) => !s)}
        safeZone={safeZone}
        onToggleSafeZone={() => setSafeZone((z) => !z)}
        countdownEnabled={countdownEnabled}
        onToggleCountdown={() => setCountdownEnabled((c) => !c)}
        onEnterRecordMode={handleToggleRecordMode}
        exportQuality={exportQuality}
        onExportQualityChange={setExportQuality}
        onStartExport={handleStartExport}
        hidden={controlsHidden}
      />

      {/* Offline Frame-Locked 60fps MP4 Export & Result Modal */}
      {exportPhase !== 'idle' && (
        <ExportModal
          phase={exportPhase}
          canvasRef={exportCanvasRef}
          domRefs={exportDomRefs}
          format={format}
          quality={exportQuality}
          totalMs={totalMs}
          activeFormatLabel={exportFormatLabel}
          isFallbackActive={isFallbackActive}
          fallbackReason={fallbackReason}
          monitorMuted={monitorMuted}
          onToggleMonitorMute={handleToggleMonitorMute}
          onCancel={handleCancelExport}
          result={exportResult}
          onExportAgain={handleStartExport}
          onClose={handleCloseExportModal}
        />
      )}
    </main>
  );
}
