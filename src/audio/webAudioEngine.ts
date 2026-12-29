import { Vector3, type Camera } from 'three';
import type { Point3, Scale, SoundPreset } from '../logic/logicTypes';

const SCALES: Record<Scale, number[]> = {
  pentatonic: [0, 2, 4, 7, 9],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

export function frequency(scale: Scale, degree: number): number {
  const notes = SCALES[scale];
  const octave = Math.floor(degree / notes.length);
  const semitone = notes[degree - octave * notes.length] + 12 * octave;
  return 440 * Math.pow(2, (semitone - 9) / 12);
}

type Effect = SoundPreset | 'step';
const duration: Record<Effect, number> = {
  chime: 1.65, pad: 3.6, bass: 0.85, jump: 0.19, collect: 0.45, water: 2, wind: 3.5, step: 0.085,
};

export class WebAudioEngine {
  private context?: AudioContext;
  private master?: GainNode;
  private opening?: Promise<void>;
  private session = 0;
  private deferOutput = typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype;
  private noise?: AudioBuffer;
  private readonly active = new Set<AudioScheduledSourceNode>();
  private readonly forward = new Vector3();
  private readonly up = new Vector3();
  muted = false;

  /** Call only from a gesture. A suspended/unavailable device never blocks the game. */
  unlock(): void {
    if (this.muted || typeof AudioContext === 'undefined') return;
    try {
      const context = this.context ?? this.open();
      if (context.state !== 'running') void context.resume().catch(() => {});
    } catch {
      this.muted = true;
    }
  }

  private open(): AudioContext {
    // On Chromium a cold default device can block the first Play for hundreds
    // of milliseconds. Start the graph in the gesture and attach output asynchronously.
    const options = { sinkId: { type: 'none' }, sampleRate: 48000 };
    const context = new AudioContext(this.deferOutput ? options : undefined);
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(context.destination);
    if (this.deferOutput && 'setSinkId' in context && typeof context.setSinkId === 'function') {
      const ready: Promise<void> = context.setSinkId('');
      const opening = ready.catch(() => {
        if (this.context !== context) return;
        // A browser can expose sink selection but disable it for this page.
        // Fall back to the standard default-output constructor in that case.
        this.deferOutput = false;
        this.context = undefined;
        this.master = undefined;
        void context.close().catch(() => {});
        this.unlock();
      }).finally(() => {
        if (this.opening === opening) this.opening = undefined;
      });
      this.opening = opening;
    }
    return context;
  }

  stop(): void {
    this.session++;
    for (const source of this.active) {
      source.stop();
      source.disconnect();
    }
    this.active.clear();
  }

  dispose(): void {
    this.stop();
    if (this.context) void this.context.close().catch(() => {});
    this.context = undefined;
    this.master = undefined;
    this.opening = undefined;
    this.noise = undefined;
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.muted) this.stop();
    else this.unlock();
  }

  follow(camera: Camera): void {
    if (!this.context || this.muted) return;
    const l = this.context.listener;
    const p = camera.position;
    const f = camera.getWorldDirection(this.forward);
    const u = this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (!l.positionX) {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
      return;
    }
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
    l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z;
  }

  play(preset: Effect, position: Point3, volume = 0.45, scale: Scale = 'pentatonic', degree = 0): void {
    const ctx = this.context;
    if (!ctx || !this.master || this.muted || volume <= 0 || this.active.size >= 32) return;
    if (this.opening) {
      const session = this.session;
      void this.opening.then(() => {
        if (session === this.session) this.play(preset, position, volume, scale, degree);
      });
      return;
    }
    const now = ctx.currentTime;
    const end = now + duration[preset];
    const panner = ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.refDistance = 3;
    panner.rolloffFactor = 0.75;
    panner.setPosition(...position);
    panner.connect(this.master);
    const envelope = ctx.createGain();
    envelope.connect(panner);
    const attack = preset === 'wind' || preset === 'pad' ? 0.45 : 0.012;
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(volume * 0.4, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    const start = (source: AudioScheduledSourceNode, node: AudioNode) => {
      source.connect(node);
      this.active.add(source);
      source.onended = () => {
        this.active.delete(source);
        source.disconnect();
      };
      source.start(now);
      source.stop(end + 0.01);
    };

    const pitch = frequency(scale, degree);
    if (preset === 'step' || preset === 'water' || preset === 'wind') {
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = this.noise;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = preset === 'step' ? 'lowpass' : 'bandpass';
      filter.frequency.value = preset === 'water' ? pitch * 5 : preset === 'step' ? 510 : pitch;
      filter.frequency.exponentialRampToValueAtTime(preset === 'wind' ? pitch * 2 : pitch / 2, end);
      filter.connect(envelope);
      start(noise, filter);
      return;
    }

    const tone = (hz: number, type: OscillatorType, glide?: number) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, now);
      if (glide) osc.frequency.exponentialRampToValueAtTime(glide, end);
      start(osc, envelope);
    };
    switch (preset) {
      case 'pad':
        tone(pitch / 2, 'triangle');
        tone(frequency(scale, degree + 2) / 2, 'sine');
        tone(frequency(scale, degree + 4) / 2, 'sine');
        break;
      case 'bass': tone(pitch / 4, 'triangle'); break;
      case 'jump': tone(pitch / 2, 'sine', pitch * 2); break;
      case 'collect': tone(pitch * 2, 'sine', pitch * 4); break;
      case 'chime':
        tone(pitch, 'sine');
        tone(frequency(scale, degree + 2), 'sine');
        tone(pitch * 2, 'sine');
        break;
    }
  }
}
