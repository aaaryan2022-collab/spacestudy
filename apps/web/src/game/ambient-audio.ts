/**
 * Lightweight Web Audio API ambient soundscape generator for studying.
 * Synthesizes Space Hum, Rain on Hull, and a Soft Lo-Fi Pad with zero
 * external audio asset dependencies.
 */
export type AmbientTrack = 'space' | 'rain' | 'lofi';

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private active = new Map<AmbientTrack, () => void>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  isPlaying(track: AmbientTrack): boolean {
    return this.active.has(track);
  }

  toggle(track: AmbientTrack): boolean {
    if (this.active.has(track)) {
      this.stop(track);
      return false;
    }
    this.start(track);
    return true;
  }

  start(track: AmbientTrack): void {
    if (this.active.has(track)) return;
    const ctx = this.ensureContext();

    if (track === 'space') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.value = 55;
      osc2.type = 'triangle';
      osc2.frequency.value = 82.4;

      filter.type = 'lowpass';
      filter.frequency.value = 140;
      gain.gain.value = 0.08;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      this.active.set(track, () => {
        osc1.stop();
        osc2.stop();
        gain.disconnect();
      });
    } else if (track === 'rain') {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.05;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();

      this.active.set(track, () => {
        noise.stop();
        gain.disconnect();
      });
    } else if (track === 'lofi') {
      const freqs = [220, 261.63, 329.63, 392.0]; // Am7 soft pad
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain.gain.value = 0.025;

      const oscs = freqs.map((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.connect(filter);
        osc.start();
        return osc;
      });

      filter.connect(gain);
      gain.connect(ctx.destination);

      this.active.set(track, () => {
        for (const o of oscs) o.stop();
        gain.disconnect();
      });
    }
  }

  stop(track: AmbientTrack): void {
    const cleanup = this.active.get(track);
    if (cleanup) {
      cleanup();
      this.active.delete(track);
    }
  }

  stopAll(): void {
    for (const track of [...this.active.keys()]) {
      this.stop(track);
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();
