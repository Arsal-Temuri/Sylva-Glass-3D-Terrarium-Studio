/**
 * Procedural Web Audio API conservatory ambience:
 * soft pink-noise rain patter on glass + subtle humid mist air tone.
 * Strictly user-initiated (never autoplays).
 */
export class TerrariumAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private mistGain: GainNode | null = null;
  private enabled = false;

  public toggle(nextEnabled: boolean, mist: number, rain: number): boolean {
    this.enabled = nextEnabled;
    if (nextEnabled) {
      this.ensureGraph();
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.updateLevels(mist, rain);
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
    return this.enabled;
  }

  private ensureGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // 2-second seamless filtered pink noise buffer
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.035) * 0.45;
    }

    // Gentle rain channel (bandpass for glass patter)
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = buffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1450;
    rainFilter.Q.value = 0.7;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.08;
    rainSource.connect(rainFilter).connect(rainGain).connect(masterGain);
    rainSource.start();
    this.rainGain = rainGain;

    // Soft conservatory mist air channel (lowpass hush)
    const mistSource = ctx.createBufferSource();
    mistSource.buffer = buffer;
    mistSource.loop = true;
    const mistFilter = ctx.createBiquadFilter();
    mistFilter.type = 'lowpass';
    mistFilter.frequency.value = 340;
    const mistGain = ctx.createGain();
    mistGain.gain.value = 0.06;
    mistSource.connect(mistFilter).connect(mistGain).connect(masterGain);
    mistSource.start();
    this.mistGain = mistGain;
  }

  public updateLevels(mist: number, rain: number) {
    if (!this.ctx || !this.masterGain || !this.rainGain || !this.mistGain) return;
    const now = this.ctx.currentTime;
    if (!this.enabled) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    this.masterGain.gain.setTargetAtTime(0.28, now, 0.18);
    this.rainGain.gain.setTargetAtTime(0.02 + rain * 0.28, now, 0.15);
    this.mistGain.gain.setTargetAtTime(0.03 + mist * 0.16, now, 0.15);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
