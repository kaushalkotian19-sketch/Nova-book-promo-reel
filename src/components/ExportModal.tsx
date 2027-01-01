import React, { useEffect, useState } from 'react';
import {
  Download,
  Share2,
  RotateCcw,
  X,
  Volume2,
  VolumeX,
  Film,
  CheckCircle2,
  Activity,
  AlertTriangle,
} from 'lucide-react';
import { StudioFormat, formatScrubTime } from '../data/promoConfig';
import {
  ExportDomRefs,
  ExportQuality,
  ExportResult,
  getExportDimensions,
} from '../export/videoExporter';

interface ExportModalProps {
  phase: 'exporting' | 'result';
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  domRefs: React.RefObject<ExportDomRefs>;
  format: StudioFormat;
  quality: ExportQuality;
  totalMs: number;
  activeFormatLabel: 'MP4' | 'WebM';
  isFallbackActive: boolean;
  fallbackReason?: string;
  monitorMuted: boolean;
  onToggleMonitorMute: () => void;
  onCancel: () => void;
  result: ExportResult | null;
  onExportAgain: () => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  phase,
  canvasRef,
  domRefs,
  format,
  quality,
  totalMs,
  activeFormatLabel,
  isFallbackActive,
  fallbackReason,
  monitorMuted,
  onToggleMonitorMute,
  onCancel,
  result,
  onExportAgain,
  onClose,
}) => {
  const [canShareFile, setCanShareFile] = useState(false);
  const dims = getExportDimensions(format, quality);

  useEffect(() => {
    if (phase !== 'result' || !result) {
      setCanShareFile(false);
      return;
    }
    try {
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
      };
      setCanShareFile(Boolean(nav.canShare && nav.canShare({ files: [result.file] })));
    } catch {
      setCanShareFile(false);
    }
  }, [phase, result]);

  const handleShare = async () => {
    if (!result) return;
    try {
      await navigator.share({
        title: 'NovaBook 60fps Promo Video',
        files: [result.file],
      });
    } catch {
      // dismissed quietly
    }
  };

  const totalFrames = Math.round((totalMs / 1000) * 60);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(7, 10, 16, 0.88)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={phase === 'exporting' ? 'Exporting Promo Video' : 'Exported Promo Video'}
    >
      <div
        className="w-full max-w-[440px] max-h-[94vh] overflow-y-auto no-scrollbar rounded-[26px] p-4 sm:p-5 text-white flex flex-col gap-3.5"
        style={{
          background: 'rgba(18, 23, 33, 0.96)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.08)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-[10px] grid place-items-center shrink-0"
              style={{
                backgroundColor:
                  phase === 'result' ? 'rgba(16,185,129,0.2)' : 'rgba(255,90,31,0.2)',
                color: phase === 'result' ? '#6EE7B7' : '#FF8C61',
              }}
            >
              {phase === 'result' ? <CheckCircle2 size={18} /> : <Film size={17} />}
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-extrabold tracking-tight truncate">
                {phase === 'exporting' ? 'Exporting 60fps MP4' : 'Video Ready'}
              </div>
              <div className="text-[11px] font-medium text-white/60 nb-mono truncate">
                {dims.label} · {phase === 'result' && result ? result.displayFormat : activeFormatLabel}
                {phase === 'result' && result ? ` · ${result.sizeMB} MB` : ''}
              </div>
            </div>
          </div>

          {phase === 'result' && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full grid place-items-center text-white/65 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Exporting Live Canvas Preview & Ref-Driven Progress (ZERO React re-renders per frame!) */}
        {phase === 'exporting' && (
          <>
            <div
              className="w-full flex items-center justify-center rounded-[18px] overflow-hidden p-2"
              style={{
                backgroundColor: '#0B0E14',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <canvas
                ref={canvasRef}
                className="block rounded-[12px] shadow-xl"
                style={{
                  maxHeight: '42vh',
                  maxWidth: '100%',
                  width: format === '9:16' ? 'auto' : '100%',
                  height: format === '9:16' ? '40vh' : 'auto',
                  objectFit: 'contain',
                }}
              />
            </div>

            {isFallbackActive && (
              <div
                className="flex items-start gap-2 text-[10.5px] font-semibold text-amber-200 px-3 py-2 rounded-[12px]"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                }}
              >
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-300" />
                <span>
                  Fallback: Real-Time MediaRecorder active.{' '}
                  {fallbackReason || 'WebCodecs H.264 unavailable.'}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px] font-bold nb-tabular">
                <span
                  ref={(el) => {
                    if (domRefs.current) domRefs.current.progressText = el;
                  }}
                  className="text-white truncate pr-2"
                >
                  {isFallbackActive
                    ? `Fallback Real-Time 0.0s / ${formatScrubTime(totalMs)}...`
                    : `Rendering frame 0 / ${totalFrames} · 60fps CFR...`}
                </span>
                <span
                  ref={(el) => {
                    if (domRefs.current) domRefs.current.progressPct = el;
                  }}
                  className="text-[#FF8C61] shrink-0"
                >
                  0%
                </span>
              </div>

              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
              >
                <div
                  ref={(el) => {
                    if (domRefs.current) domRefs.current.progressBar = el;
                  }}
                  className="h-full rounded-full"
                  style={{
                    width: '0%',
                    background: 'linear-gradient(90deg, #FF5A1F 0%, #F5D28C 100%)',
                  }}
                />
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-300/90 nb-mono">
                <Activity size={12} />
                <span
                  ref={(el) => {
                    if (domRefs.current) domRefs.current.healthText = el;
                  }}
                >
                  Initializing 60fps H.264 encoder...
                </span>
              </div>

              <div
                ref={(el) => {
                  if (domRefs.current) domRefs.current.healthWarn = el;
                }}
                style={{
                  display: 'none',
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                }}
                className="text-[10.5px] font-semibold text-amber-200 text-center px-2.5 py-1.5 rounded-[10px]"
              />

              <div className="text-[11px] font-medium text-white/55 text-center">
                Keep this tab open until export finishes.
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isFallbackActive && (
                <button
                  type="button"
                  onClick={onToggleMonitorMute}
                  className="h-10 px-3 rounded-[12px] text-[11.5px] font-bold flex items-center gap-1.5 cursor-pointer bg-white/8 hover:bg-white/14 transition-colors text-white/85"
                >
                  {monitorMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{monitorMuted ? 'Muted' : 'Monitor'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 h-10 rounded-[12px] text-[12px] font-bold cursor-pointer bg-white/10 hover:bg-red-500/25 hover:text-red-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </>
        )}

        {/* Result Modal */}
        {phase === 'result' && result && (
          <>
            <div
              className="w-full flex items-center justify-center rounded-[18px] overflow-hidden p-2"
              style={{
                backgroundColor: '#0B0E14',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <video
                src={result.url}
                controls
                playsInline
                className="block rounded-[12px]"
                style={{
                  maxHeight: '42vh',
                  maxWidth: '100%',
                  width: format === '9:16' ? 'auto' : '100%',
                }}
              />
            </div>

            {/* Clear Engine Badge: Offline 60fps MP4 (Frame-Locked) vs Fallback warning */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold nb-mono"
                style={
                  result.isFallback
                    ? {
                        backgroundColor: 'rgba(245, 158, 11, 0.16)',
                        border: '1px solid rgba(245, 158, 11, 0.38)',
                        color: '#FDE68A',
                      }
                    : {
                        backgroundColor: 'rgba(16, 185, 129, 0.16)',
                        border: '1px solid rgba(16, 185, 129, 0.38)',
                        color: '#6EE7B7',
                      }
                }
              >
                {result.isFallback ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                <span>{result.engineLabel}</span>
              </div>

              <div className="text-[11px] font-medium text-white/60 nb-mono text-center">
                {result.totalFrames ? `${result.totalFrames} frames · ` : ''}
                {result.sizeMB} MB · avg {result.avgFrameMs} ms/frame
              </div>

              {result.isFallback && result.fallbackReason && (
                <div className="text-[10.5px] text-amber-200/85 text-center leading-snug">
                  {result.fallbackReason}
                </div>
              )}

              {result.audioNote && (
                <div
                  className="w-full text-[11px] leading-snug text-sky-200/95 text-center px-3 py-2 rounded-[12px]"
                  style={{ backgroundColor: 'rgba(14, 165, 233, 0.12)' }}
                >
                  {result.audioNote}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={result.url}
                download={result.filename}
                className="w-full h-11 rounded-[14px] text-[13px] font-extrabold text-white flex items-center justify-center gap-2"
                style={{
                  backgroundColor: '#FF5A1F',
                  boxShadow: '0 8px 22px rgba(255, 90, 31, 0.42)',
                }}
              >
                <Download size={16} />
                <span>Save to Phone</span>
              </a>

              {canShareFile && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="w-full h-10 rounded-[13px] text-[12.5px] font-bold text-white flex items-center justify-center gap-2 cursor-pointer bg-white/12 hover:bg-white/18 transition-colors"
                >
                  <Share2 size={15} />
                  <span>Share</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportAgain}
                  className="h-10 rounded-[12px] text-[12px] font-bold text-white/85 flex items-center justify-center gap-1.5 cursor-pointer bg-white/8 hover:bg-white/14 transition-colors"
                >
                  <RotateCcw size={13} />
                  <span>Export Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-[12px] text-[12px] font-bold text-white/75 flex items-center justify-center cursor-pointer bg-white/6 hover:bg-white/12 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>

            {result.ext === 'webm' && (
              <div
                className="text-[11px] leading-snug text-amber-200/90 text-center px-3 py-2 rounded-[12px]"
                style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)' }}
              >
                Saved as WebM. CapCut/VN can convert to MP4 before uploading to Instagram Reels.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
