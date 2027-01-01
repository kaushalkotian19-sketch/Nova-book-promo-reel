/**
 * Synthesized Web Audio API SFX Engine for NovaBook 3D Keynote Promo Studio.
 * Zero external audio files. Supports dual routing to BOTH speaker monitoring
 * (audioCtx.destination) and a MediaStreamAudioDestinationNode for video export.
 */

class PromoSfxEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterBus: GainNode | null = null;
  private monitorGain: GainNode | null = null;
  private exportDest: MediaStreamAudioDestinationNode | null = null;
  public enabled = true;
  private monitorMuted = false;

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterBus = this.ctx.createGain();
      this.masterBus.gain.value = 1;

      this.monitorGain = this.ctx.createGain();
      this.monitorGain.gain.value = this.monitorMuted ? 0 : 1;

      this.masterBus.connect(this.monitorGain);
      this.monitorGain.connect(this.ctx.destination);

      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.exportDest = this.ctx.createMediaStreamDestination();
        this.masterBus.connect(this.exportDest);
      }

      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Returns live audio tracks from the MediaStreamAudioDestinationNode for MediaRecorder. */
  public getExportAudioTracks(): MediaStreamTrack[] {
    this.unlock();
    if (!this.exportDest) return [];
    return this.exportDest.stream.getAudioTracks();
  }

  /** Optional monitor mute toggle during export without silencing recorded audio track. */
  public setMonitorMuted(muted: boolean): void {
    this.monitorMuted = muted;
    if (this.monitorGain && this.ctx) {
      this.monitorGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
    }
  }

  public isMonitorMuted(): boolean {
    return this.monitorMuted;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private getTarget(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled || !this.ctx || !this.masterBus || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.masterBus };
  }

  /** Soft tactile ceramic tap click */
  public playTap(): void {
    const t = this.getTarget();
    if (!t) return;
    const { ctx, out } = t;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.048);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Gentle filtered-noise air whoosh for major 3D camera sweeps */
  public playWhoosh(durationSec = 0.42): void {
    const t = this.getTarget();
    if (!t || !this.noiseBuffer) return;
    const { ctx, out } = t;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.15, now);
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + durationSec * 0.45);
    filter.frequency.exponentialRampToValueAtTime(320, now + durationSec);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + durationSec * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + durationSec + 0.03);
  }

  /** Crisp soft two-note notification ding for the Android push alert */
  public playPushDing(): void {
    const t = this.getTarget();
    if (!t) return;
    const { ctx, out } = t;
    const now = ctx.currentTime;

    const notes = [
      { freq: 880, start: 0, dur: 0.28, amp: 0.095 },
      { freq: 1174.66, start: 0.09, dur: 0.44, amp: 0.1 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(n.freq * 2, now + n.start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.18, now + n.start);

      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.linearRampToValueAtTime(n.amp, now + n.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(out);

      osc.start(now + n.start);
      overtone.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
      overtone.stop(now + n.start + n.dur + 0.02);
    }
  }

  /** Warm sub-bass swell + shimmer chord at the Glass Eclipse midpoint */
  public playEclipseSwell(): void {
    const t = this.getTarget();
    if (!t) return;
    const { ctx, out } = t;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(52, now);
    sub.frequency.exponentialRampToValueAtTime(78, now + 0.55);
    sub.frequency.exponentialRampToValueAtTime(49, now + 1.45);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.18, now + 0.52);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 1.6);

    const shimmerFreqs = [293.66, 440.0, 554.37, 659.25];
    shimmerFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.12 + idx * 0.05);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.linearRampToValueAtTime(2200, now + 0.65);
      filter.frequency.exponentialRampToValueAtTime(700, now + 1.6);

      g.gain.setValueAtTime(0.0001, now + 0.12);
      g.gain.linearRampToValueAtTime(0.032, now + 0.58);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(now + 0.1);
      osc.stop(now + 1.7);
    });
  }

  /** Soft celebratory confirm chime for slot lock */
  public playConfirmChime(): void {
    const t = this.getTarget();
    if (!t) return;
    const { ctx, out } = t;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.0001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.072, now + i * 0.045 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.34);
      osc.connect(g);
      g.connect(out);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.36);
    });
  }

  /** Crisp countdown beep (monitor only, never exported) */
  public playCountdownTick(finalGo = false): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(finalGo ? 880 : 520, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(finalGo ? 0.095 : 0.065, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (finalGo ? 0.24 : 0.14));
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Pre-renders the entire synced SFX timeline into an AudioBuffer for Frame-Locked MP4 encoding. */
  public async renderOfflineAudioBuffer(
    durationMs: number,
    cueTimes: Array<{ type: 'tap' | 'whoosh' | 'ding' | 'chime' | 'eclipse'; atSec: number; durSec?: number }>,
    sampleRate = 48000
  ): Promise<AudioBuffer | null> {
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineCtx) return null;

    const totalSamples = Math.ceil((durationMs / 1000) * sampleRate);
    const off = new OfflineCtx(2, totalSamples, sampleRate);

    const nLen = Math.floor(sampleRate * 0.9);
    const nBuf = off.createBuffer(1, nLen, sampleRate);
    const nd = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

    for (const c of cueTimes) {
      const t0 = c.atSec;
      if (t0 < 0 || t0 >= durationMs / 1000) continue;

      if (c.type === 'tap') {
        const osc = off.createOscillator();
        const g = off.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, t0);
        osc.frequency.exponentialRampToValueAtTime(190, t0 + 0.048);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.16, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
        osc.connect(g);
        g.connect(off.destination);
        osc.start(t0);
        osc.stop(t0 + 0.065);
      } else if (c.type === 'whoosh') {
        const dur = c.durSec ?? 0.44;
        const src = off.createBufferSource();
        src.buffer = nBuf;
        const flt = off.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.setValueAtTime(1.15, t0);
        flt.frequency.setValueAtTime(220, t0);
        flt.frequency.exponentialRampToValueAtTime(1250, t0 + dur * 0.45);
        flt.frequency.exponentialRampToValueAtTime(320, t0 + dur);
        const g = off.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.085, t0 + dur * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(off.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } else if (c.type === 'ding') {
        const notes = [
          { f: 880, s: 0, d: 0.28, a: 0.095 },
          { f: 1174.66, s: 0.09, d: 0.44, a: 0.1 },
        ];
        for (const n of notes) {
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.f, t0 + n.s);
          g.gain.setValueAtTime(0.0001, t0 + n.s);
          g.gain.linearRampToValueAtTime(n.a, t0 + n.s + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.s + n.d);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(t0 + n.s);
          osc.stop(t0 + n.s + n.d + 0.02);
        }
      } else if (c.type === 'chime') {
        [523.25, 659.25, 783.99].forEach((f, i) => {
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t0 + i * 0.045);
          g.gain.setValueAtTime(0.0001, t0 + i * 0.045);
          g.gain.linearRampToValueAtTime(0.072, t0 + i * 0.045 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.045 + 0.34);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(t0 + i * 0.045);
          osc.stop(t0 + i * 0.045 + 0.36);
        });
      } else if (c.type === 'eclipse') {
        const sub = off.createOscillator();
        const sg = off.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(52, t0);
        sub.frequency.exponentialRampToValueAtTime(78, t0 + 0.55);
        sub.frequency.exponentialRampToValueAtTime(49, t0 + 1.45);
        sg.gain.setValueAtTime(0.0001, t0);
        sg.gain.linearRampToValueAtTime(0.18, t0 + 0.52);
        sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.55);
        sub.connect(sg);
        sg.connect(off.destination);
        sub.start(t0);
        sub.stop(t0 + 1.6);

        [293.66, 440, 554.37, 659.25].forEach((f, idx) => {
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t0 + 0.12 + idx * 0.05);
          g.gain.setValueAtTime(0.0001, t0 + 0.12);
          g.gain.linearRampToValueAtTime(0.032, t0 + 0.58);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.65);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(t0 + 0.1);
          osc.stop(t0 + 1.7);
        });
      }
    }

    return off.startRendering();
  }
}

export const promoSfx = new PromoSfxEngine();
