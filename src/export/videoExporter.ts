import {
  StudioFormat,
  StudioPreset,
  VerticalPackId,
  formatScrubTime,
  getTotalDurationMs,
} from '../data/promoConfig';
import { promoSfx } from '../audio/promoSfx';
import { createPromoCache } from './promoCache';
import { renderPromoFrameCached } from './renderPromoFrame';

export type ExportQuality = '720p' | '1080p';
export type ExportFps = 60;

export interface ExportDimensions {
  width: number;
  height: number;
  bitrate: number;
  label: string;
}

export function getExportDimensions(format: StudioFormat, quality: ExportQuality): ExportDimensions {
  if (format === '9:16') {
    return quality === '1080p'
      ? { width: 1080, height: 1920, bitrate: 10_000_000, label: '1080×1920 · 60fps' }
      : { width: 720, height: 1280, bitrate: 6_000_000, label: '720×1280 · 60fps' };
  }
  return quality === '1080p'
    ? { width: 1920, height: 1080, bitrate: 10_000_000, label: '1920×1080 · 60fps' }
    : { width: 1280, height: 720, bitrate: 6_000_000, label: '1280×720 · 60fps' };
}

export interface ChosenCodec {
  mimeType: string;
  ext: 'mp4' | 'webm';
  displayFormat: 'MP4' | 'WebM';
}

const FALLBACK_MIME_PRIORITY: string[] = [
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function selectBestFallbackCodec(): ChosenCodec | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const mime of FALLBACK_MIME_PRIORITY) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        const isMp4 = mime.startsWith('video/mp4');
        return {
          mimeType: mime,
          ext: isMp4 ? 'mp4' : 'webm',
          displayFormat: isMp4 ? 'MP4' : 'WebM',
        };
      }
    } catch {
      // continue checking
    }
  }
  return { mimeType: '', ext: 'webm', displayFormat: 'WebM' };
}

/**
 * H.264 Level 4.0 / 4.2 profiles required for 720p60 / 1080p60 WebCodecs encoding.
 * NEVER uses Level 3.0 (avc1.42E01E), which rejects 60fps HD streams.
 */
const H264_60FPS_PROFILES: string[] = [
  'avc1.64002a', // High L4.2
  'avc1.4d002a', // Main L4.2
  'avc1.42002a', // Baseline L4.2
  'avc1.640028', // High L4.0
  'avc1.4d0028', // Main L4.0
  'avc1.420028', // Baseline L4.0
];

const HW_ACCEL_MODES: Array<'prefer-hardware' | 'no-preference'> = [
  'prefer-hardware',
  'no-preference',
];

export interface SelectedVideoEncoderConfig {
  codec: string;
  width: number;
  height: number;
  bitrate: number;
  framerate: 60;
  hardwareAcceleration: 'prefer-hardware' | 'no-preference';
}

export async function probeH264VideoConfig(
  width: number,
  height: number,
  bitrate: number
): Promise<SelectedVideoEncoderConfig | null> {
  try {
    if (typeof window === 'undefined') return null;
    const VE = (window as unknown as { VideoEncoder?: typeof VideoEncoder }).VideoEncoder;
    const VF = (window as unknown as { VideoFrame?: typeof VideoFrame }).VideoFrame;
    if (!VE || !VF || typeof VE.isConfigSupported !== 'function') return null;

    for (const codec of H264_60FPS_PROFILES) {
      for (const hardwareAcceleration of HW_ACCEL_MODES) {
        try {
          const candidate: SelectedVideoEncoderConfig = {
            codec,
            width,
            height,
            bitrate,
            framerate: 60,
            hardwareAcceleration,
          };
          const sup = await VE.isConfigSupported(candidate);
          if (sup.supported) {
            return candidate;
          }
        } catch {
          // try next profile / acceleration mode
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function checkFrameLockedSupport(): Promise<boolean> {
  const cfg = await probeH264VideoConfig(720, 1280, 6_000_000);
  return cfg !== null;
}

interface SelectedAudioEncoderConfig {
  webCodec: 'mp4a.40.2' | 'opus';
  muxerCodec: 'aac' | 'opus';
  chunkFrames: number;
  bitrate: number;
}

async function probeAudioEncoderConfig(): Promise<SelectedAudioEncoderConfig | null> {
  if (typeof window === 'undefined') return null;
  const AE = (window as unknown as { AudioEncoder?: typeof AudioEncoder }).AudioEncoder;
  const AD = (window as unknown as { AudioData?: typeof AudioData }).AudioData;
  if (!AE || !AD || typeof AE.isConfigSupported !== 'function') return null;

  const candidates: SelectedAudioEncoderConfig[] = [
    { webCodec: 'mp4a.40.2', muxerCodec: 'aac', chunkFrames: 1024, bitrate: 128_000 },
    { webCodec: 'opus', muxerCodec: 'opus', chunkFrames: 960, bitrate: 128_000 },
  ];

  for (const c of candidates) {
    try {
      const sup = await AE.isConfigSupported({
        codec: c.webCodec,
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: c.bitrate,
      });
      if (sup.supported) return c;
    } catch {
      // try next audio codec
    }
  }
  return null;
}

export interface ExportResult {
  blob: Blob;
  file: File;
  url: string;
  filename: string;
  ext: 'mp4' | 'webm';
  displayFormat: 'MP4' | 'WebM';
  sizeMB: string;
  durationMs: number;
  avgFrameMs: number;
  engineLabel: string;
  isFallback: boolean;
  fallbackReason?: string;
  audioIncluded: boolean;
  audioNote?: string;
  totalFrames?: number;
}

export interface ExportDomRefs {
  progressBar: HTMLDivElement | null;
  progressText: HTMLSpanElement | null;
  progressPct: HTMLSpanElement | null;
  healthText: HTMLSpanElement | null;
  healthWarn: HTMLDivElement | null;
}

interface ExportSfxCue {
  id: string;
  type: 'tap' | 'whoosh' | 'ding' | 'chime' | 'eclipse';
  atMs: number;
  durSec?: number;
  play: () => void;
}

function buildExportSfxCues(preset: StudioPreset): ExportSfxCue[] {
  const bookStart = 3500;
  const posStart = preset === '35s' ? 10000 : 10500;
  const pushStart = preset === '35s' ? 17500 : 18500;
  const plansStart = preset === '55s' ? 23500 : -1;
  const syncStart = preset === '55s' ? 31500 : -1;
  const eclipseStart = preset === '35s' ? 22000 : 40000;
  const endStart = preset === '35s' ? 28500 : 47500;

  const list: ExportSfxCue[] = [
    { id: 'whoosh-enter', type: 'whoosh', durSec: 0.55, atMs: 2180, play: () => promoSfx.playWhoosh(0.55) },
    { id: 'tap-unit', type: 'tap', atMs: bookStart + 1020, play: () => promoSfx.playTap() },
    { id: 'tap-slot', type: 'tap', atMs: bookStart + 2270, play: () => promoSfx.playTap() },
    { id: 'tap-confirm', type: 'tap', atMs: bookStart + 3620, play: () => promoSfx.playTap() },
    { id: 'confirm-chime', type: 'chime', atMs: bookStart + 3720, play: () => promoSfx.playConfirmChime() },
    { id: 'whoosh-pos', type: 'whoosh', durSec: 0.46, atMs: posStart + 40, play: () => promoSfx.playWhoosh(0.46) },
    { id: 'tap-addon', type: 'tap', atMs: posStart + 2220, play: () => promoSfx.playTap() },
    { id: 'whoosh-qr', type: 'whoosh', durSec: 0.38, atMs: posStart + 3680, play: () => promoSfx.playWhoosh(0.38) },
    { id: 'whoosh-push', type: 'whoosh', durSec: 0.4, atMs: pushStart + 40, play: () => promoSfx.playWhoosh(0.4) },
    { id: 'push-ding', type: 'ding', atMs: pushStart + 520, play: () => promoSfx.playPushDing() },
    { id: 'whoosh-eclipse', type: 'whoosh', durSec: 0.52, atMs: eclipseStart + 60, play: () => promoSfx.playWhoosh(0.52) },
    { id: 'tap-eclipse', type: 'tap', atMs: eclipseStart + 1850, play: () => promoSfx.playTap() },
    { id: 'eclipse-swell', type: 'eclipse', atMs: eclipseStart + 2450, play: () => promoSfx.playEclipseSwell() },
    { id: 'whoosh-end', type: 'whoosh', durSec: 0.48, atMs: endStart + 40, play: () => promoSfx.playWhoosh(0.48) },
  ];

  if (plansStart > 0) {
    list.push(
      { id: 'whoosh-plans', type: 'whoosh', durSec: 0.4, atMs: plansStart + 40, play: () => promoSfx.playWhoosh(0.4) },
      { id: 'tap-onetime', type: 'tap', atMs: plansStart + 2020, play: () => promoSfx.playTap() },
      { id: 'tap-monthly', type: 'tap', atMs: plansStart + 5120, play: () => promoSfx.playTap() }
    );
  }
  if (syncStart > 0) {
    list.push(
      { id: 'whoosh-sync', type: 'whoosh', durSec: 0.42, atMs: syncStart + 40, play: () => promoSfx.playWhoosh(0.42) },
      { id: 'tap-cancel', type: 'tap', atMs: syncStart + 2920, play: () => promoSfx.playTap() }
    );
  }
  return list;
}

export interface ExportController {
  cancel: () => void;
}

export interface StartExportOptions {
  canvas: HTMLCanvasElement;
  format: StudioFormat;
  preset: StudioPreset;
  packId: VerticalPackId;
  quality: ExportQuality;
  includeSfx: boolean;
  domRefs: ExportDomRefs;
  onEngineResolved: (info: { formatLabel: 'MP4' | 'WebM'; isFallback: boolean; reason?: string }) => void;
  onComplete: (result: ExportResult) => void;
  onError: (message: string) => void;
  onCancel: () => void;
}

type WakeLockSentinelLike = { release: () => Promise<void> };

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function updateOfflineHud(
  refs: ExportDomRefs,
  frameIdx: number,
  totalFrames: number,
  avgMs: number,
  codecLabel: string
) {
  const pct = totalFrames > 0 ? Math.min(100, ((frameIdx + 1) / totalFrames) * 100) : 0;
  if (refs.progressBar) refs.progressBar.style.width = `${pct.toFixed(1)}%`;
  if (refs.progressPct) refs.progressPct.textContent = `${Math.round(pct)}%`;
  if (refs.progressText) {
    refs.progressText.textContent = `Rendering frame ${frameIdx + 1} / ${totalFrames} · 60fps CFR...`;
  }
  if (refs.healthText && avgMs > 0) {
    refs.healthText.textContent = `${avgMs.toFixed(1)} ms/frame · H.264 ${codecLabel}`;
  }
  if (refs.healthWarn) {
    refs.healthWarn.style.display = 'none';
  }
}

function updateFallbackHud(
  refs: ExportDomRefs,
  elapsedMs: number,
  totalMs: number,
  avgMs: number,
  quality: ExportQuality
) {
  const pct = totalMs > 0 ? Math.min(100, (elapsedMs / totalMs) * 100) : 0;
  if (refs.progressBar) refs.progressBar.style.width = `${pct.toFixed(1)}%`;
  if (refs.progressPct) refs.progressPct.textContent = `${Math.round(pct)}%`;
  if (refs.progressText) {
    refs.progressText.textContent = `Fallback Real-Time ${formatScrubTime(elapsedMs)} / ${formatScrubTime(totalMs)}...`;
  }
  if (refs.healthText && avgMs > 0) {
    const estFps = Math.min(60, Math.round(1000 / Math.max(1, avgMs)));
    refs.healthText.textContent = `${avgMs.toFixed(1)} ms/frame · ~${estFps} fps`;
  }
  if (refs.healthWarn) {
    refs.healthWarn.style.display = 'block';
    refs.healthWarn.textContent =
      quality === '1080p'
        ? 'WebCodecs H.264 L4.2 unavailable — using MediaRecorder fallback (720p Fast recommended).'
        : 'WebCodecs H.264 unavailable on this browser — using real-time MediaRecorder fallback.';
  }
}

export function startCanvasVideoExport(opts: StartExportOptions): ExportController {
  let cancelled = false;
  let rafId: number | null = null;
  let recorder: MediaRecorder | null = null;
  let wakeLock: WakeLockSentinelLike | null = null;
  let videoStream: MediaStream | null = null;
  let combinedStream: MediaStream | null = null;

  const cleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (videoStream) {
      videoStream.getTracks().forEach((tr) => tr.stop());
      videoStream = null;
    }
    if (combinedStream) {
      combinedStream.getVideoTracks().forEach((tr) => tr.stop());
      combinedStream = null;
    }
    if (wakeLock) {
      void wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  };

  /**
   * PRIMARY ENGINE: Offline Frame-Locked 60 FPS MP4 (WebCodecs VideoEncoder + mp4-muxer).
   * Exact CFR timestamps — zero dropped frames regardless of mobile CPU speed!
   */
  const runOfflineFrameLocked60 = async (
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    dims: ExportDimensions,
    totalMs: number,
    cache: ReturnType<typeof createPromoCache>,
    videoCfg: SelectedVideoEncoderConfig
  ): Promise<void> => {
    // Load mp4-muxer (bundled npm package)
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    if (cancelled) {
      cleanup();
      opts.onCancel();
      return;
    }

    opts.onEngineResolved({ formatLabel: 'MP4', isFallback: false });

    const cues = buildExportSfxCues(opts.preset);
    if (opts.domRefs.healthText) {
      opts.domRefs.healthText.textContent = 'Preparing offline audio & H.264 encoder...';
    }

    // Safe offline audio probing: AAC ('mp4a.40.2') first, then Opus ('opus'), else video-only MP4
    let audioCfg: SelectedAudioEncoderConfig | null = null;
    let audioBuffer: AudioBuffer | null = null;
    if (opts.includeSfx) {
      audioCfg = await probeAudioEncoderConfig();
      if (audioCfg) {
        try {
          audioBuffer = await promoSfx.renderOfflineAudioBuffer(
            totalMs,
            cues.map((c) => ({ type: c.type, atSec: c.atMs / 1000, durSec: c.durSec })),
            48000
          );
        } catch {
          audioBuffer = null;
          audioCfg = null;
        }
      }
    }

    const useAudio = Boolean(audioCfg && audioBuffer);
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width: dims.width,
        height: dims.height,
      },
      audio:
        useAudio && audioCfg
          ? {
              codec: audioCfg.muxerCodec,
              numberOfChannels: 2,
              sampleRate: 48000,
            }
          : undefined,
      fastStart: 'in-memory',
    });

    let encoderFatalError: string | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addVideoChunk(chunk, meta);
        } catch (err) {
          encoderFatalError = err instanceof Error ? err.message : 'Muxer rejected video chunk.';
        }
      },
      error: (err) => {
        encoderFatalError = err.message || 'WebCodecs H.264 video encoder error.';
      },
    });

    videoEncoder.configure({
      codec: videoCfg.codec,
      width: videoCfg.width,
      height: videoCfg.height,
      bitrate: videoCfg.bitrate,
      framerate: 60,
      hardwareAcceleration: videoCfg.hardwareAcceleration,
    });

    // Encode synced offline audio track first (fast ~0.1–0.3s)
    let audioIncluded = false;
    let audioNote: string | undefined;
    if (useAudio && audioCfg && audioBuffer) {
      try {
        let audioFailed = false;
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            try {
              muxer.addAudioChunk(chunk, meta);
            } catch {
              audioFailed = true;
            }
          },
          error: () => {
            audioFailed = true;
          },
        });
        audioEncoder.configure({
          codec: audioCfg.webCodec,
          sampleRate: 48000,
          numberOfChannels: 2,
          bitrate: audioCfg.bitrate,
        });

        const ch0 = audioBuffer.getChannelData(0);
        const ch1 = audioBuffer.getChannelData(1);
        const frameChunk = audioCfg.chunkFrames;

        for (let offset = 0; offset < audioBuffer.length; offset += frameChunk) {
          if (cancelled || audioFailed) break;
          const len = Math.min(frameChunk, audioBuffer.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(ch0.subarray(offset, offset + len), 0);
          planar.set(ch1.subarray(offset, offset + len), len);
          const ad = new AudioData({
            format: 'f32-planar',
            sampleRate: 48000,
            numberOfFrames: len,
            numberOfChannels: 2,
            timestamp: Math.round((offset / 48000) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(ad);
          ad.close();

          while (audioEncoder.encodeQueueSize > 8 && !cancelled && !audioFailed) {
            await sleep(5);
          }
        }
        if (!cancelled && !audioFailed) {
          await audioEncoder.flush();
          audioIncluded = true;
        }
        try {
          audioEncoder.close();
        } catch {}
      } catch {
        audioIncluded = false;
      }
    }

    if (opts.includeSfx && !audioIncluded) {
      audioNote = '60fps MP4 exported (add background track in CapCut/VN)';
    }

    // Exact Constant Frame Rate (60 fps) offline rendering loop
    const fps = 60;
    const totalFrames = Math.round((totalMs / 1000) * fps);
    const durationUs = Math.round(1_000_000 / fps);
    let renderSum = 0;

    for (let i = 0; i < totalFrames; i++) {
      if (cancelled || encoderFatalError) break;

      const tMs = (i / fps) * 1000;
      const timestampUs = Math.round((i * 1_000_000) / fps);

      const t0 = performance.now();
      renderPromoFrameCached(ctx, tMs, cache);
      renderSum += performance.now() - t0;

      const frame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: durationUs,
      });
      videoEncoder.encode(frame, { keyFrame: i % 120 === 0 });
      frame.close(); // IMMEDIATELY close to prevent mobile memory crashes!

      // Backpressure queue guard
      while (videoEncoder.encodeQueueSize > 6 && !cancelled && !encoderFatalError) {
        await sleep(10);
      }

      // Yield every 10 frames so progress bar repaints smoothly & Cancel stays responsive
      if (i % 10 === 0 || i === totalFrames - 1) {
        updateOfflineHud(
          opts.domRefs,
          i,
          totalFrames,
          renderSum / (i + 1),
          videoCfg.codec
        );
        await sleep(0);
      }
    }

    if (cancelled) {
      try {
        videoEncoder.close();
      } catch {}
      cleanup();
      opts.onCancel();
      return;
    }

    if (encoderFatalError) {
      try {
        videoEncoder.close();
      } catch {}
      throw new Error(encoderFatalError);
    }

    if (opts.domRefs.progressText) {
      opts.domRefs.progressText.textContent = 'Finalizing 60fps MP4 file...';
    }
    await videoEncoder.flush();
    videoEncoder.close();
    muxer.finalize();
    cleanup();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    if (blob.size === 0) {
      throw new Error('Exported MP4 buffer was empty. Try 720p Fast.');
    }

    const filename = `novabook-${opts.packId}-${opts.preset}-60fps.mp4`;
    const file = new File([blob], filename, { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);

    opts.onComplete({
      blob,
      file,
      url,
      filename,
      ext: 'mp4',
      displayFormat: 'MP4',
      sizeMB: (blob.size / (1024 * 1024)).toFixed(2),
      durationMs: totalMs,
      avgFrameMs: Number((renderSum / Math.max(1, totalFrames)).toFixed(1)),
      engineLabel: 'Offline 60fps MP4 (Frame-Locked)',
      isFallback: false,
      audioIncluded,
      audioNote,
      totalFrames,
    });
  };

  /**
   * FALLBACK ENGINE ONLY: Real-Time captureStream(60) + MediaRecorder.
   * Only triggered if WebCodecs VideoEncoder / H.264 L4.x / mp4-muxer is unavailable.
   */
  const runFallbackMediaRecorder = async (
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    dims: ExportDimensions,
    totalMs: number,
    cache: ReturnType<typeof createPromoCache>,
    fallbackReason: string
  ): Promise<void> => {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Video export is unsupported on this browser. Please use Android Chrome.');
    }
    const captureFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof captureFn !== 'function') {
      throw new Error('Neither WebCodecs nor captureStream() is available in this browser.');
    }
    const codec = selectBestFallbackCodec();
    if (!codec) {
      throw new Error('No supported MP4 or WebM video codec was found on this device.');
    }

    opts.onEngineResolved({
      formatLabel: codec.displayFormat,
      isFallback: true,
      reason: fallbackReason,
    });

    // Warm up 3 frames before starting fallback recorder
    for (const wt of [0, 4800, 14500]) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          renderPromoFrameCached(ctx, wt, cache);
          resolve();
        });
      });
    }
    renderPromoFrameCached(ctx, 0, cache);
    if (cancelled) {
      cleanup();
      opts.onCancel();
      return;
    }

    videoStream = canvas.captureStream(60);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    let audioIncluded = false;
    if (opts.includeSfx) {
      const aTracks = promoSfx.getExportAudioTracks();
      if (aTracks.length > 0) {
        tracks.push(...aTracks);
        audioIncluded = true;
      }
    }
    combinedStream = new MediaStream(tracks);

    const recorderOpts: MediaRecorderOptions = { videoBitsPerSecond: dims.bitrate };
    if (codec.mimeType) recorderOpts.mimeType = codec.mimeType;

    const chunks: BlobPart[] = [];
    recorder = new MediaRecorder(combinedStream, recorderOpts);

    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => {
      if (cancelled) return;
      cancelled = true;
      cleanup();
      opts.onError('Fallback MediaRecorder stopped unexpectedly. Try 720p Fast.');
    };

    const donePromise = new Promise<void>((resolve) => {
      if (!recorder) return resolve();
      recorder.onstop = () => resolve();
    });

    const cues = buildExportSfxCues(opts.preset);
    const fired = new Set<string>();

    recorder.start(250);
    const startNow = performance.now();
    let prevElapsed = 0;
    let renderSum = 0;
    let frameCount = 0;
    let lastHudUpdate = 0;

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.min(totalMs, Math.max(0, now - startNow));

      const rt0 = performance.now();
      renderPromoFrameCached(ctx, elapsed, cache);
      renderSum += performance.now() - rt0;
      frameCount++;

      if (opts.includeSfx) {
        for (let i = 0; i < cues.length; i++) {
          const cue = cues[i];
          if (!fired.has(cue.id) && cue.atMs > prevElapsed && cue.atMs <= elapsed) {
            fired.add(cue.id);
            cue.play();
          }
        }
      }
      prevElapsed = elapsed;

      if (now - lastHudUpdate > 200 || elapsed >= totalMs) {
        lastHudUpdate = now;
        updateFallbackHud(
          opts.domRefs,
          elapsed,
          totalMs,
          renderSum / Math.max(1, frameCount),
          opts.quality
        );
      }

      if (elapsed >= totalMs) {
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    await donePromise;
    cleanup();

    if (cancelled) {
      opts.onCancel();
      return;
    }

    const finalMime = codec.mimeType || recorder.mimeType || (codec.ext === 'mp4' ? 'video/mp4' : 'video/webm');
    const blob = new Blob(chunks, { type: finalMime });
    if (blob.size === 0) {
      throw new Error('The exported video was empty. Try 720p Fast in Android Chrome.');
    }

    const filename = `novabook-${opts.packId}-${opts.preset}.${codec.ext}`;
    const file = new File([blob], filename, { type: finalMime });
    const url = URL.createObjectURL(blob);

    opts.onComplete({
      blob,
      file,
      url,
      filename,
      ext: codec.ext,
      displayFormat: codec.displayFormat,
      sizeMB: (blob.size / (1024 * 1024)).toFixed(2),
      durationMs: totalMs,
      avgFrameMs: Number((renderSum / Math.max(1, frameCount)).toFixed(1)),
      engineLabel: 'Real-Time MediaRecorder',
      isFallback: true,
      fallbackReason,
      audioIncluded,
    });
  };

  const run = async () => {
    const dims = getExportDimensions(opts.format, opts.quality);
    const totalMs = getTotalDurationMs(opts.preset);

    // Strictly lock export canvas internal buffer to dpr = 1 (never multiply by devicePixelRatio!)
    opts.canvas.width = dims.width;
    opts.canvas.height = dims.height;
    const ctx = opts.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context for video export.');
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([document.fonts.ready, sleep(1800)]);
    }
    if (cancelled) {
      cleanup();
      opts.onCancel();
      return;
    }

    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock?.request) {
        wakeLock = await nav.wakeLock.request('screen');
      }
    } catch {
      // Safe fallback
    }

    // Build all offscreen bitmaps ONCE before recording starts!
    const cache = createPromoCache(opts.format, opts.preset, opts.packId, dims.width, dims.height);

    // MANDATORY PRIMARY PATH: Offline Frame-Locked 60 FPS MP4 via WebCodecs + mp4-muxer
    const hasWebCodecs =
      typeof window !== 'undefined' &&
      typeof (window as unknown as { VideoEncoder?: unknown }).VideoEncoder !== 'undefined';

    if (hasWebCodecs) {
      const videoCfg = await probeH264VideoConfig(dims.width, dims.height, dims.bitrate);
      if (videoCfg) {
        try {
          await runOfflineFrameLocked60(opts.canvas, ctx, dims, totalMs, cache, videoCfg);
          return;
        } catch (err) {
          if (cancelled) {
            cleanup();
            opts.onCancel();
            return;
          }
          const reason =
            err instanceof Error ? err.message : 'Offline WebCodecs encoder failed to initialize.';
          await runFallbackMediaRecorder(opts.canvas, ctx, dims, totalMs, cache, reason);
          return;
        }
      } else {
        await runFallbackMediaRecorder(
          opts.canvas,
          ctx,
          dims,
          totalMs,
          cache,
          'H.264 Level 4.0/4.2 60fps not supported by this browser.'
        );
        return;
      }
    }

    await runFallbackMediaRecorder(
      opts.canvas,
      ctx,
      dims,
      totalMs,
      cache,
      'WebCodecs VideoEncoder unavailable in this browser.'
    );
  };

  void run().catch((err: unknown) => {
    if (cancelled) return;
    cancelled = true;
    cleanup();
    opts.onError(
      err instanceof Error ? err.message : 'Unable to export video on this device. Please try Android Chrome.'
    );
  });

  return {
    cancel: () => {
      if (cancelled) return;
      cancelled = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {}
      }
      cleanup();
      opts.onCancel();
    },
  };
}
