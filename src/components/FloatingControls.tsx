import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  EyeOff,
  Smartphone,
  Monitor,
  Timer,
  Scan,
  Download,
} from 'lucide-react';
import {
  StudioFormat,
  StudioPreset,
  VERTICAL_PACKS,
  VerticalPackId,
  formatScrubTime,
  getTimeline,
  getTotalDurationMs,
} from '../data/promoConfig';
import { ExportQuality } from '../export/videoExporter';

export interface ControlDomRefs {
  scrubber: HTMLInputElement | null;
  timeText: HTMLSpanElement | null;
  beatText: HTMLSpanElement | null;
  liveFpsText: HTMLSpanElement | null;
}

interface FloatingControlsProps {
  format: StudioFormat;
  onFormatChange: (f: StudioFormat) => void;
  preset: StudioPreset;
  onPresetChange: (p: StudioPreset) => void;
  packId: VerticalPackId;
  onPackChange: (id: VerticalPackId) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  initialElapsedMs: number;
  onScrub: (ms: number) => void;
  controlDomRefs: React.RefObject<ControlDomRefs>;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  safeZone: boolean;
  onToggleSafeZone: () => void;
  countdownEnabled: boolean;
  onToggleCountdown: () => void;
  onEnterRecordMode: () => void;
  exportQuality: ExportQuality;
  onExportQualityChange: (q: ExportQuality) => void;
  onStartExport: () => void;
  hidden: boolean;
}

export const FloatingControls: React.FC<FloatingControlsProps> = ({
  format,
  onFormatChange,
  preset,
  onPresetChange,
  packId,
  onPackChange,
  isPlaying,
  onTogglePlay,
  onRestart,
  initialElapsedMs,
  onScrub,
  controlDomRefs,
  sfxEnabled,
  onToggleSfx,
  safeZone,
  onToggleSafeZone,
  countdownEnabled,
  onToggleCountdown,
  onEnterRecordMode,
  exportQuality,
  onExportQualityChange,
  onStartExport,
  hidden,
}) => {
  const totalMs = getTotalDurationMs(preset);
  const beats = getTimeline(preset);
  const initialBeatLabel =
    beats.find((b) => initialElapsedMs >= b.startMs && initialElapsedMs < b.endMs)?.label ||
    beats[beats.length - 1].label;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-50 w-[min(96vw,920px)]"
      style={{
        transform: hidden ? 'translate(-50%, 140%)' : 'translate(-50%, 0)',
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? 'none' : 'auto',
        transition: 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1), opacity 240ms ease',
      }}
    >
      <div
        className="rounded-[22px] p-3 text-white flex flex-col gap-2.5"
        style={{
          background: 'rgba(15, 19, 28, 0.86)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255,255,255,0.08)',
        }}
      >
        {/* Row 1: Transport + Direct-DOM Scrubber Timeline (zero React setState in rAF!) */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="h-9 px-3.5 rounded-[12px] flex items-center gap-1.5 text-[12px] font-bold shrink-0 cursor-pointer"
            style={{
              backgroundColor: '#FF5A1F',
              color: '#FFFFFF',
              boxShadow: '0 4px 14px rgba(255, 90, 31, 0.36)',
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="h-9 w-9 rounded-[11px] flex items-center justify-center shrink-0 cursor-pointer hover:bg-white/10 transition-colors"
            style={{ border: '1px solid rgba(255,255,255,0.12)' }}
            aria-label="Restart"
            title="Restart (R)"
          >
            <RotateCcw size={14} />
          </button>

          <div className="flex-1 flex flex-col gap-1 min-w-0">
            <div className="relative flex items-center">
              <input
                ref={(el) => {
                  if (controlDomRefs.current) controlDomRefs.current.scrubber = el;
                }}
                type="range"
                min={0}
                max={totalMs}
                step={16}
                defaultValue={Math.min(initialElapsedMs, totalMs)}
                onChange={(e) => onScrub(Number(e.target.value))}
                className="studio-scrubber w-full relative z-10"
                aria-label="Scrub timeline"
              />
              {/* Scene divider ticks */}
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 pointer-events-none h-2">
                {beats.slice(1).map((b) => (
                  <span
                    key={b.id}
                    style={{
                      position: 'absolute',
                      left: `${(b.startMs / totalMs) * 100}%`,
                      width: 1.5,
                      height: 8,
                      backgroundColor: 'rgba(255,255,255,0.34)',
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold text-white/60 nb-mono">
              <span
                ref={(el) => {
                  if (controlDomRefs.current) controlDomRefs.current.timeText = el;
                }}
              >
                {formatScrubTime(initialElapsedMs)} / {formatScrubTime(totalMs)}
              </span>
              <span
                ref={(el) => {
                  if (controlDomRefs.current) controlDomRefs.current.beatText = el;
                }}
                className="truncate max-w-[180px] text-white/80"
              >
                {initialBeatLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartExport}
            className="h-9 px-3 rounded-[11px] flex items-center gap-1.5 text-[11.5px] font-extrabold shrink-0 cursor-pointer text-white transition-colors"
            style={{
              backgroundColor: '#10B981',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.34)',
            }}
            title="Download frame-locked 60fps MP4 straight to your phone"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Download 60fps MP4</span>
            <span className="sm:hidden">60fps MP4</span>
          </button>

          <button
            type="button"
            onClick={onEnterRecordMode}
            className="h-9 px-2.5 rounded-[11px] flex items-center gap-1.5 text-[11px] font-bold shrink-0 cursor-pointer hover:bg-white/10 transition-colors"
            style={{ border: '1px solid rgba(255,255,255,0.14)' }}
            title="Hide controls for screen recording (H)"
          >
            <EyeOff size={13} />
            <span className="hidden md:inline">Record (H)</span>
          </button>
        </div>

        {/* Row 2: Format, Preset, Vertical Pack Swapper, Export Quality, Live FPS & Utility toggles */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-2"
          style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Format Switch */}
            <div className="flex items-center p-0.5 rounded-[10px] bg-white/8">
              <button
                type="button"
                onClick={() => onFormatChange('9:16')}
                className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: format === '9:16' ? 'rgba(255,255,255,0.16)' : 'transparent',
                  color: format === '9:16' ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                }}
              >
                <Smartphone size={11} />
                9:16
              </button>
              <button
                type="button"
                onClick={() => onFormatChange('16:9')}
                className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: format === '16:9' ? 'rgba(255,255,255,0.16)' : 'transparent',
                  color: format === '16:9' ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                }}
              >
                <Monitor size={11} />
                16:9
              </button>
            </div>

            {/* Preset Switch */}
            <div className="flex items-center p-0.5 rounded-[10px] bg-white/8">
              <button
                type="button"
                onClick={() => onPresetChange('35s')}
                className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: preset === '35s' ? 'rgba(255,255,255,0.16)' : 'transparent',
                  color: preset === '35s' ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                }}
              >
                35s Ad Cut
              </button>
              <button
                type="button"
                onClick={() => onPresetChange('55s')}
                className="px-2.5 py-1 rounded-[8px] text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: preset === '55s' ? 'rgba(255,255,255,0.16)' : 'transparent',
                  color: preset === '55s' ? '#FFFFFF' : 'rgba(255,255,255,0.58)',
                }}
              >
                55s Feature Reel
              </button>
            </div>

            {/* Vertical Pack Swapper */}
            <div className="flex items-center p-0.5 rounded-[10px] bg-white/8">
              {(Object.keys(VERTICAL_PACKS) as VerticalPackId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPackChange(id)}
                  className="px-2 py-1 rounded-[8px] text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: packId === id ? 'rgba(255, 90, 31, 0.28)' : 'transparent',
                    color: packId === id ? '#FFB091' : 'rgba(255,255,255,0.58)',
                  }}
                >
                  {VERTICAL_PACKS[id].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Subtle Live FPS indicator (updated via direct DOM ref, hidden in Record Mode) */}
            <span
              className="h-7 px-2 rounded-[8px] flex items-center gap-1.5 text-[10px] font-bold nb-mono whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                color: '#6EE7B7',
                border: '1px solid rgba(16, 185, 129, 0.26)',
              }}
              title="Live canvas preview framerate"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span
                ref={(el) => {
                  if (controlDomRefs.current) controlDomRefs.current.liveFpsText = el;
                }}
              >
                Live: 60 fps
              </span>
            </span>

            {/* Export Resolution Selector (always 60fps CFR) */}
            <div className="flex items-center p-0.5 rounded-[10px] bg-white/8">
              <button
                type="button"
                onClick={() => onExportQualityChange('720p')}
                className="px-2 py-1 rounded-[8px] text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: exportQuality === '720p' ? 'rgba(16,185,129,0.28)' : 'transparent',
                  color: exportQuality === '720p' ? '#6EE7B7' : 'rgba(255,255,255,0.58)',
                }}
                title="Default crisp mobile export (720×1280 @ 60fps, 6 Mbps)"
              >
                720p60
              </button>
              <button
                type="button"
                onClick={() => onExportQualityChange('1080p')}
                className="px-2 py-1 rounded-[8px] text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: exportQuality === '1080p' ? 'rgba(16,185,129,0.28)' : 'transparent',
                  color: exportQuality === '1080p' ? '#6EE7B7' : 'rgba(255,255,255,0.58)',
                }}
                title="Full HD export (1080×1920 @ 60fps, 10 Mbps)"
              >
                1080p60
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleCountdown}
              className="h-7 px-2 rounded-[8px] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: countdownEnabled ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)',
                color: countdownEnabled ? '#FFFFFF' : 'rgba(255,255,255,0.52)',
              }}
              title="3-2-1 Countdown before play"
            >
              <Timer size={11} />
              3-2-1
            </button>

            <button
              type="button"
              onClick={onToggleSafeZone}
              className="h-7 px-2 rounded-[8px] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: safeZone ? 'rgba(14,165,233,0.28)' : 'rgba(255,255,255,0.05)',
                color: safeZone ? '#7DD3FC' : 'rgba(255,255,255,0.52)',
              }}
              title="Toggle Instagram Reels safe-zone guide"
            >
              <Scan size={11} />
              Safe Zone
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              className="h-7 px-2 rounded-[8px] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: sfxEnabled ? 'rgba(16,185,129,0.24)' : 'rgba(255,255,255,0.05)',
                color: sfxEnabled ? '#6EE7B7' : 'rgba(255,255,255,0.52)',
              }}
              title="Toggle synthesized Web Audio SFX"
            >
              {sfxEnabled ? <Volume2 size={11} /> : <VolumeX size={11} />}
              {sfxEnabled ? 'SFX On' : 'SFX Off'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
