// Studio-grade Procedural Web Audio SFX Engine for Excard
// Signal chain: Dry Bus + Stereo Arcane Hall Convolver Reverb -> DynamicsCompressor -> Master Gain -> Destination

export type SfxKind =
  | 'summon'
  | 'spell'
  | 'attack'
  | 'destroy'
  | 'damage'
  | 'trigger'
  | 'draw'
  | 'discard'
  | 'intercept'
  | 'excard'
  | 'excard_revert'
  | 'excard_glass'
  | 'excard_blade'
  | 'excard_maw'
  | 'excard_chime'
  | 'excard_slash'
  | 'phase'
  | 'awaken'
  | 'vengeance'
  | 'vengeance_impale'
  | 'heavy_hit'
  | 'finisher'
  | 'victory'
  | 'defeat'
  | 'ui_click';

const STORAGE_KEY = 'excard-sound-enabled';
const MASTER_VOLUME = 0.85;

interface AudioEngine {
  ctx: AudioContext;
  dryBus: GainNode;
  reverbSend: GainNode;
  compressor: DynamicsCompressorNode;
  masterGain: GainNode;
  noiseBuffer: AudioBuffer;
}

let engine: AudioEngine | null = null;
let soundEnabled = loadInitialSoundEnabled();

function loadInitialSoundEnabled(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'false' || saved === '0') return false;
      if (saved === 'true' || saved === '1') return true;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return true;
}

function persistSoundEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // Ignore storage access errors
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function toggleSound(): boolean {
  soundEnabled = !soundEnabled;
  persistSoundEnabled(soundEnabled);
  if (engine) {
    const now = engine.ctx.currentTime;
    engine.masterGain.gain.cancelScheduledValues(now);
    engine.masterGain.gain.setTargetAtTime(soundEnabled ? MASTER_VOLUME : 0, now, 0.015);
    if (soundEnabled && engine.ctx.state === 'suspended') {
      engine.ctx.resume().catch(() => {});
    }
  }
  return soundEnabled;
}

/** Synthesizes a lush, warm stereo arcane-hall impulse response (cached once per AudioContext). */
function createArcaneHallImpulse(ctx: AudioContext, duration = 1.85): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);

  // Early reflections (seconds, gain, pan bias)
  const earlyReflections: [number, number, number][] = [
    [0.011, 0.42, -0.5],
    [0.019, 0.36, 0.55],
    [0.029, 0.28, -0.35],
    [0.043, 0.22, 0.4],
    [0.061, 0.16, -0.2],
  ];

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lpState = 0;
    const damp = 0.34; // gentle high-frequency air absorption

    for (let i = 0; i < length; i++) {
      const t = i / rate;
      // Smooth pre-delay & dual-stage exponential tail
      const env =
        t < 0.008
          ? t / 0.008
          : 0.65 * Math.exp(-t * 2.75) + 0.35 * Math.exp(-t * 5.8);
      const white = Math.random() * 2 - 1;
      lpState += damp * (white - lpState);
      data[i] = lpState * env * 0.55;
    }

    for (const [erTime, erGain, panBias] of earlyReflections) {
      const idx = Math.floor(erTime * rate);
      if (idx < length) {
        const chScale = ch === 0 ? 1 - panBias * 0.35 : 1 + panBias * 0.35;
        data[idx] += erGain * chScale * (Math.random() > 0.5 ? 1 : -1);
      }
    }
  }
  return impulse;
}

/** Creates a reusable 2-second white noise buffer to avoid per-SFX buffer allocations. */
function createNoiseBuffer(ctx: AudioContext, duration = 2.0): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function ensureAudioEngine(): AudioEngine | null {
  if (typeof window === 'undefined') return null;
  if (!engine) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;

    const ctx = new Ctx();

    // DynamicsCompressor prevents clipping when multiple dramatic SFX overlap
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(soundEnabled ? MASTER_VOLUME : 0, ctx.currentTime);

    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(1.0, ctx.currentTime);

    // Stereo arcane hall reverb bus
    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.9, ctx.currentTime);

    const convolver = ctx.createConvolver();
    convolver.buffer = createArcaneHallImpulse(ctx);

    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.setValueAtTime(6800, ctx.currentTime);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.55, ctx.currentTime);

    // Wire signal chain:
    // dryBus -> compressor -> masterGain -> destination
    // reverbSend -> convolver -> reverbFilter -> reverbReturn -> compressor
    dryBus.connect(compressor);
    reverbSend.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(reverbReturn);
    reverbReturn.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    engine = {
      ctx,
      dryBus,
      reverbSend,
      compressor,
      masterGain,
      noiseBuffer: createNoiseBuffer(ctx),
    };
  }

  if (engine.ctx.state === 'suspended') {
    engine.ctx.resume().catch(() => {});
  }
  return engine;
}

// Auto-unlock AudioContext on first user gesture (pointerdown or keydown)
if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    if (soundEnabled) {
      const eng = ensureAudioEngine();
      if (eng && eng.ctx.state === 'suspended') {
        eng.ctx.resume().catch(() => {});
      }
    }
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
  };
  window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
}

// ===== SYNTHESIS PRIMITIVES =====

/** Pitch micro-randomization (default 0.95 to 1.05) to prevent audio fatigue. */
function pitchJitter(spread = 0.05): number {
  return 1 + (Math.random() * 2 - 1) * spread;
}

function connectOutput(
  eng: AudioEngine,
  source: AudioNode,
  dryLevel: number,
  wetLevel: number,
  pan = 0
): void {
  let out: AudioNode = source;
  if (pan !== 0 && typeof eng.ctx.createStereoPanner === 'function') {
    const panner = eng.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), eng.ctx.currentTime);
    source.connect(panner);
    out = panner;
  }
  if (dryLevel > 0) {
    if (dryLevel === 1) {
      out.connect(eng.dryBus);
    } else {
      const g = eng.ctx.createGain();
      g.gain.setValueAtTime(dryLevel, eng.ctx.currentTime);
      out.connect(g);
      g.connect(eng.dryBus);
    }
  }
  if (wetLevel > 0) {
    const wg = eng.ctx.createGain();
    wg.gain.setValueAtTime(wetLevel, eng.ctx.currentTime);
    out.connect(wg);
    wg.connect(eng.reverbSend);
  }
}

interface ToneOpts {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  dur: number;
  gain: number;
  delay?: number;
  attack?: number;
  dry?: number;
  wet?: number;
  pan?: number;
  detune?: number;
  filterType?: BiquadFilterType;
  filterStart?: number;
  filterEnd?: number;
  filterQ?: number;
}

function playTone(eng: AudioEngine, baseTime: number, opts: ToneOpts): void {
  const { ctx } = eng;
  const t0 = baseTime + (opts.delay ?? 0);
  const atk = Math.min(opts.attack ?? 0.006, opts.dur * 0.45);
  const tEnd = t0 + opts.dur;

  const osc = ctx.createOscillator();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), t0);
  if (opts.endFreq !== undefined && opts.endFreq !== opts.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), tEnd);
  }
  if (opts.detune) {
    osc.detune.setValueAtTime(opts.detune, t0);
  }

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(opts.gain, t0 + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  let tail: AudioNode = osc;
  if (opts.filterType && opts.filterStart) {
    const flt = ctx.createBiquadFilter();
    flt.type = opts.filterType;
    flt.Q.setValueAtTime(opts.filterQ ?? 1.0, t0);
    flt.frequency.setValueAtTime(Math.max(40, opts.filterStart), t0);
    if (opts.filterEnd !== undefined && opts.filterEnd !== opts.filterStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEnd), tEnd);
    }
    tail.connect(flt);
    tail = flt;
  }

  tail.connect(amp);
  connectOutput(eng, amp, opts.dry ?? 1.0, opts.wet ?? 0.25, opts.pan ?? 0);

  osc.start(t0);
  osc.stop(tEnd + 0.03);
}

interface FmOpts {
  carrierFreq: number;
  carrierEndFreq?: number;
  modRatio: number;
  modIndex: number;
  modDecay?: number;
  dur: number;
  gain: number;
  delay?: number;
  attack?: number;
  carrierType?: OscillatorType;
  modType?: OscillatorType;
  dry?: number;
  wet?: number;
  pan?: number;
}

/** 2-operator FM voice with decaying modulation index for authentic bells, steel clangs, and crystals. */
function playFm(eng: AudioEngine, baseTime: number, opts: FmOpts): void {
  const { ctx } = eng;
  const t0 = baseTime + (opts.delay ?? 0);
  const atk = Math.min(opts.attack ?? 0.004, opts.dur * 0.4);
  const tEnd = t0 + opts.dur;
  const modDecay = opts.modDecay ?? opts.dur * 0.55;

  const carrier = ctx.createOscillator();
  carrier.type = opts.carrierType ?? 'sine';
  carrier.frequency.setValueAtTime(Math.max(20, opts.carrierFreq), t0);
  if (opts.carrierEndFreq !== undefined && opts.carrierEndFreq !== opts.carrierFreq) {
    carrier.frequency.exponentialRampToValueAtTime(Math.max(20, opts.carrierEndFreq), tEnd);
  }

  const mod = ctx.createOscillator();
  mod.type = opts.modType ?? 'sine';
  const modStartFreq = Math.max(20, opts.carrierFreq * opts.modRatio);
  mod.frequency.setValueAtTime(modStartFreq, t0);
  if (opts.carrierEndFreq !== undefined && opts.carrierEndFreq !== opts.carrierFreq) {
    mod.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.carrierEndFreq * opts.modRatio),
      tEnd
    );
  }

  const modGain = ctx.createGain();
  const peakDev = Math.max(1, opts.carrierFreq * opts.modIndex);
  modGain.gain.setValueAtTime(peakDev, t0);
  modGain.gain.exponentialRampToValueAtTime(0.5, t0 + Math.max(0.02, modDecay));

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(opts.gain, t0 + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(amp);
  connectOutput(eng, amp, opts.dry ?? 1.0, opts.wet ?? 0.35, opts.pan ?? 0);

  mod.start(t0);
  carrier.start(t0);
  mod.stop(tEnd + 0.03);
  carrier.stop(tEnd + 0.03);
}

interface NoiseOpts {
  dur: number;
  gain: number;
  filterType?: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  midFreq?: number;
  q?: number;
  delay?: number;
  attack?: number;
  dry?: number;
  wet?: number;
  pan?: number;
}

/** Filtered noise envelope using the cached noise buffer with random start offset. */
function playNoise(eng: AudioEngine, baseTime: number, opts: NoiseOpts): void {
  const { ctx, noiseBuffer } = eng;
  const t0 = baseTime + (opts.delay ?? 0);
  const atk = Math.min(opts.attack ?? 0.008, opts.dur * 0.45);
  const tEnd = t0 + opts.dur;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const maxOffset = Math.max(0, noiseBuffer.duration - 0.1);
  const offset = Math.random() * maxOffset;

  const flt = ctx.createBiquadFilter();
  flt.type = opts.filterType ?? 'bandpass';
  flt.Q.setValueAtTime(opts.q ?? 1.6, t0);
  flt.frequency.setValueAtTime(Math.max(40, opts.startFreq), t0);
  if (opts.midFreq !== undefined) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.midFreq), t0 + opts.dur * 0.45);
    flt.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.endFreq ?? opts.startFreq),
      tEnd
    );
  } else if (opts.endFreq !== undefined && opts.endFreq !== opts.startFreq) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), tEnd);
  }

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(opts.gain, t0 + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  src.connect(flt);
  flt.connect(amp);
  connectOutput(eng, amp, opts.dry ?? 1.0, opts.wet ?? 0.2, opts.pan ?? 0);

  src.start(t0, offset);
  src.stop(tEnd + 0.03);
}

/** Tight sub-bass impact drop (dry-focused so low-end hits cleanly without muddying the reverb). */
function playSubDrop(
  eng: AudioEngine,
  baseTime: number,
  startFreq: number,
  endFreq: number,
  dur: number,
  gain: number,
  delay = 0
): void {
  playTone(eng, baseTime, {
    type: 'sine',
    startFreq,
    endFreq,
    dur,
    gain,
    delay,
    attack: 0.004,
    dry: 1.0,
    wet: 0.06,
  });
  // Subtle harmonic punch layer
  playTone(eng, baseTime, {
    type: 'triangle',
    startFreq: startFreq * 1.5,
    endFreq: Math.max(30, endFreq * 1.35),
    dur: dur * 0.55,
    gain: gain * 0.38,
    delay,
    attack: 0.003,
    dry: 0.9,
    wet: 0.08,
  });
}

// ===== MAIN SFX DISPATCHER =====

export function playSfx(kind: SfxKind): void {
  if (!soundEnabled) return;
  const eng = ensureAudioEngine();
  if (!eng) return;

  const now = eng.ctx.currentTime;
  const p = pitchJitter(0.05); // 0.95 – 1.05 shared per-event pitch micro-randomization

  switch (kind) {
    case 'ui_click': {
      // Ultra-clean, subtle 40ms crystalline tactile UI tick
      playNoise(eng, now, {
        dur: 0.014,
        gain: 0.045,
        filterType: 'highpass',
        startFreq: 4800 * p,
        q: 1.0,
        attack: 0.001,
        dry: 1.0,
        wet: 0.05,
      });
      playFm(eng, now, {
        carrierFreq: 1760 * p,
        carrierEndFreq: 1320 * p,
        modRatio: 2.76,
        modIndex: 0.45,
        modDecay: 0.018,
        dur: 0.04,
        gain: 0.065,
        attack: 0.0015,
        dry: 1.0,
        wet: 0.14,
      });
      break;
    }

    case 'draw': {
      // Crisp parchment card-slide sweep + paper snap + delicate glass chime
      playNoise(eng, now, {
        dur: 0.115,
        gain: 0.14,
        filterType: 'bandpass',
        startFreq: 1650 * p,
        endFreq: 4400 * p,
        q: 2.1,
        attack: 0.016,
        dry: 1.0,
        wet: 0.16,
        pan: -0.15,
      });
      // Paper flick/snap
      playNoise(eng, now, {
        dur: 0.036,
        gain: 0.11,
        filterType: 'highpass',
        startFreq: 3800 * p,
        q: 1.2,
        delay: 0.055,
        attack: 0.002,
        dry: 1.0,
        wet: 0.1,
      });
      playTone(eng, now, {
        type: 'triangle',
        startFreq: 245 * p,
        endFreq: 115 * p,
        dur: 0.038,
        gain: 0.06,
        delay: 0.052,
        attack: 0.002,
        dry: 1.0,
        wet: 0.05,
      });
      // Delicate glass chime
      playFm(eng, now, {
        carrierFreq: 1046.5 * p,
        modRatio: 2.0,
        modIndex: 0.9,
        modDecay: 0.08,
        dur: 0.24,
        gain: 0.055,
        delay: 0.072,
        dry: 0.85,
        wet: 0.48,
        pan: 0.18,
      });
      playFm(eng, now, {
        carrierFreq: 1568 * p,
        modRatio: 2.0,
        modIndex: 0.65,
        modDecay: 0.07,
        dur: 0.22,
        gain: 0.038,
        delay: 0.105,
        dry: 0.8,
        wet: 0.55,
        pan: 0.25,
      });
      break;
    }

    case 'discard': {
      // Mystical soul-burn swept filter whoosh + pentatonic crystal soul-orb arpeggio
      playNoise(eng, now, {
        dur: 0.28,
        gain: 0.14,
        filterType: 'bandpass',
        startFreq: 900 * p,
        midFreq: 2900 * p,
        endFreq: 620 * p,
        q: 2.8,
        attack: 0.025,
        dry: 0.95,
        wet: 0.38,
      });
      playTone(eng, now, {
        type: 'sawtooth',
        startFreq: 330 * p,
        endFreq: 145 * p,
        dur: 0.22,
        gain: 0.065,
        attack: 0.01,
        filterType: 'lowpass',
        filterStart: 1200,
        filterEnd: 260,
        dry: 0.9,
        wet: 0.25,
      });
      // Pentatonic crystal soul-orb arpeggio (E5, G5, B5, D6, E6)
      const orbNotes = [659.25, 783.99, 987.77, 1174.66, 1318.51];
      orbNotes.forEach((freq, i) => {
        playFm(eng, now, {
          carrierFreq: freq * p,
          modRatio: 3.0,
          modIndex: 1.15,
          modDecay: 0.09,
          dur: 0.28 + i * 0.04,
          gain: 0.052 - i * 0.004,
          delay: 0.045 + i * 0.042,
          attack: 0.004,
          dry: 0.78,
          wet: 0.62,
          pan: (i % 2 === 0 ? -1 : 1) * (0.18 + i * 0.08),
        });
      });
      break;
    }

    case 'summon': {
      // Heavy gravity sub-bass slam + metallic arcane ring + shimmering major-9th chord bloom
      playSubDrop(eng, now, 145 * p, 36, 0.34, 0.34, 0);
      playNoise(eng, now, {
        dur: 0.17,
        gain: 0.16,
        filterType: 'bandpass',
        startFreq: 1050 * p,
        endFreq: 260,
        q: 1.4,
        attack: 0.004,
        dry: 1.0,
        wet: 0.28,
      });
      // Metallic arcane ring
      playFm(eng, now, {
        carrierFreq: 523.25 * p,
        modRatio: 1.414,
        modIndex: 2.6,
        modDecay: 0.16,
        dur: 0.48,
        gain: 0.09,
        delay: 0.012,
        dry: 0.85,
        wet: 0.55,
      });
      // Shimmering Cmaj9 chord bloom (C4, G4, B4, D5, E5)
      const maj9 = [
        { f: 261.63, pan: -0.35, g: 0.075 },
        { f: 392.0, pan: 0.35, g: 0.07 },
        { f: 493.88, pan: -0.2, g: 0.058 },
        { f: 587.33, pan: 0.22, g: 0.055 },
        { f: 659.25, pan: 0.0, g: 0.052 },
      ];
      maj9.forEach((v, i) => {
        playFm(eng, now, {
          carrierFreq: v.f * p,
          modRatio: 2.0,
          modIndex: 0.85,
          modDecay: 0.22,
          dur: 0.54,
          gain: v.g,
          delay: 0.038 + i * 0.022,
          attack: 0.055,
          carrierType: i < 2 ? 'triangle' : 'sine',
          dry: 0.72,
          wet: 0.7,
          pan: v.pan,
        });
      });
      break;
    }

    case 'spell': {
      // Swirling harp/celesta FM crystal glissando + airy arcane sweep
      playNoise(eng, now, {
        dur: 0.38,
        gain: 0.11,
        filterType: 'bandpass',
        startFreq: 1100 * p,
        endFreq: 5400 * p,
        q: 3.4,
        attack: 0.04,
        dry: 0.8,
        wet: 0.6,
      });
      // Lydian crystal harp glissando (D5, F#5, A5, B5, D6, E6, A6)
      const gliss = [587.33, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1760.0];
      gliss.forEach((freq, i) => {
        playFm(eng, now, {
          carrierFreq: freq * p,
          modRatio: 3.0,
          modIndex: 1.35,
          modDecay: 0.11,
          dur: 0.34 + i * 0.03,
          gain: 0.062 - i * 0.004,
          delay: i * 0.032,
          attack: 0.003,
          dry: 0.75,
          wet: 0.68,
          pan: -0.45 + (i / (gliss.length - 1)) * 0.9,
        });
      });
      break;
    }

    case 'attack': {
      // Whip-fast kinetic blade whoosh + aggressive metallic strike
      playNoise(eng, now, {
        dur: 0.145,
        gain: 0.2,
        filterType: 'bandpass',
        startFreq: 520 * p,
        midFreq: 4200 * p,
        endFreq: 1350 * p,
        q: 1.8,
        attack: 0.012,
        dry: 1.0,
        wet: 0.22,
      });
      // Aggressive metallic strike
      playFm(eng, now, {
        carrierFreq: 660 * p,
        carrierEndFreq: 420 * p,
        modRatio: 2.41,
        modIndex: 4.2,
        modDecay: 0.09,
        dur: 0.22,
        gain: 0.14,
        delay: 0.048,
        attack: 0.002,
        dry: 1.0,
        wet: 0.34,
      });
      playTone(eng, now, {
        type: 'sawtooth',
        startFreq: 880 * p,
        endFreq: 165 * p,
        dur: 0.12,
        gain: 0.11,
        delay: 0.045,
        attack: 0.002,
        filterType: 'lowpass',
        filterStart: 4200,
        filterEnd: 650,
        dry: 1.0,
        wet: 0.2,
      });
      playSubDrop(eng, now, 175 * p, 52, 0.11, 0.18, 0.048);
      break;
    }

    case 'heavy_hit': {
      // Extra low-end layered on top of 'attack' for strong blows
      playSubDrop(eng, now, 130 * p, 34, 0.38, 0.4);
      playNoise(eng, now, { dur: 0.3, gain: 0.22, filterType: 'lowpass', startFreq: 1500, endFreq: 130, attack: 0.002, wet: 0.4 });
      break;
    }

    case 'finisher': {
      // Rising blade, then a deep boom that rings through the hall
      playNoise(eng, now, { dur: 0.22, gain: 0.2, filterType: 'bandpass', startFreq: 700, endFreq: 6500, q: 2, attack: 0.15, wet: 0.5 });
      playSubDrop(eng, now, 150, 27, 0.95, 0.5, 0.2);
      playNoise(eng, now, { dur: 0.75, gain: 0.26, filterType: 'lowpass', startFreq: 2600, endFreq: 90, delay: 0.2, attack: 0.002, wet: 0.7 });
      playFm(eng, now, { carrierFreq: 196, modRatio: 2.76, modIndex: 3, modDecay: 0.5, dur: 1.7, gain: 0.12, delay: 0.2, wet: 0.8 });
      break;
    }

    case 'victory': {
      // Rising D major fanfare
      [293.66, 369.99, 440, 587.33].forEach((f, i) => {
        const last = i === 3;
        playTone(eng, now, { type: 'sawtooth', startFreq: f, dur: last ? 1.5 : 0.3, gain: 0.085, delay: i * 0.14, attack: 0.02, filterType: 'lowpass', filterStart: 2600, filterEnd: 900, wet: 0.6 });
        playFm(eng, now, { carrierFreq: f * 2, modRatio: 2, modIndex: 0.8, dur: last ? 1.8 : 0.5, gain: 0.05, delay: i * 0.14, wet: 0.7 });
      });
      break;
    }

    case 'defeat': {
      // Slow falling minor line
      [293.66, 261.63, 220, 146.83].forEach((f, i) => {
        playTone(eng, now, { type: 'triangle', startFreq: f, endFreq: f * 0.985, dur: i === 3 ? 1.9 : 0.6, gain: 0.12, delay: i * 0.3, attack: 0.05, filterType: 'lowpass', filterStart: 1400, filterEnd: 400, wet: 0.8 });
      });
      break;
    }

    case 'intercept': {
      // Authentic resonant steel kite-shield clang (inharmonic FM metallic partials + solid thud + harmonic ring)
      playSubDrop(eng, now, 165 * p, 48, 0.16, 0.22, 0);
      playNoise(eng, now, {
        dur: 0.085,
        gain: 0.16,
        filterType: 'bandpass',
        startFreq: 760 * p,
        endFreq: 320,
        q: 1.5,
        attack: 0.002,
        dry: 1.0,
        wet: 0.2,
      });
      // Three inharmonic steel plate FM partials
      const partials = [
        { f: 428, ratio: 1.414, idx: 4.8, dur: 0.52, g: 0.14, pan: -0.15 },
        { f: 794, ratio: 2.756, idx: 3.6, dur: 0.42, g: 0.11, pan: 0.18 },
        { f: 1268, ratio: 1.732, idx: 2.9, dur: 0.34, g: 0.08, pan: 0.0 },
      ];
      partials.forEach((pt) => {
        playFm(eng, now, {
          carrierFreq: pt.f * p,
          modRatio: pt.ratio,
          modIndex: pt.idx,
          modDecay: 0.12,
          dur: pt.dur,
          gain: pt.g,
          attack: 0.0015,
          dry: 0.95,
          wet: 0.55,
          pan: pt.pan,
        });
      });
      // Pure harmonic shield ring-out
      playTone(eng, now, {
        type: 'sine',
        startFreq: 428 * p,
        dur: 0.62,
        gain: 0.075,
        delay: 0.01,
        attack: 0.008,
        dry: 0.8,
        wet: 0.65,
      });
      playTone(eng, now, {
        type: 'sine',
        startFreq: 1098 * p,
        dur: 0.48,
        gain: 0.045,
        delay: 0.015,
        attack: 0.01,
        dry: 0.75,
        wet: 0.65,
      });
      break;
    }

    case 'destroy': {
      // Dual razor blade cross-slash + cascading glass-shatter micro-shards + deep sub-bass boom
      // Slash 1 & Slash 2
      [0, 0.052].forEach((d, idx) => {
        playNoise(eng, now, {
          dur: 0.095,
          gain: 0.2,
          filterType: 'highpass',
          startFreq: (idx === 0 ? 4400 : 5100) * p,
          endFreq: 1400 * p,
          q: 2.2,
          delay: d,
          attack: 0.002,
          dry: 1.0,
          wet: 0.28,
          pan: idx === 0 ? -0.3 : 0.3,
        });
        playFm(eng, now, {
          carrierFreq: (idx === 0 ? 1120 : 1340) * p,
          carrierEndFreq: 260 * p,
          modRatio: 2.5,
          modIndex: 3.4,
          modDecay: 0.06,
          dur: 0.11,
          gain: 0.11,
          delay: d,
          attack: 0.002,
          dry: 1.0,
          wet: 0.3,
          pan: idx === 0 ? -0.3 : 0.3,
        });
      });
      // Deep sub-bass boom
      playSubDrop(eng, now, 132 * p, 29, 0.46, 0.34, 0.065);
      playNoise(eng, now, {
        dur: 0.34,
        gain: 0.22,
        filterType: 'lowpass',
        startFreq: 900 * p,
        endFreq: 140,
        q: 1.2,
        delay: 0.065,
        attack: 0.004,
        dry: 1.0,
        wet: 0.32,
      });
      // Cascading glass-shatter micro-shards
      playNoise(eng, now, {
        dur: 0.16,
        gain: 0.13,
        filterType: 'highpass',
        startFreq: 5200,
        q: 1.0,
        delay: 0.07,
        attack: 0.003,
        dry: 0.9,
        wet: 0.45,
      });
      const shardFreqs = [2180, 3420, 2760, 4190, 1940, 3860, 2980, 4620];
      shardFreqs.forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * pitchJitter(0.08),
          modRatio: 2.756,
          modIndex: 2.2,
          modDecay: 0.04,
          dur: 0.07 + Math.random() * 0.07,
          gain: 0.055 * (1 - i * 0.07),
          delay: 0.072 + i * 0.026 + Math.random() * 0.015,
          attack: 0.001,
          dry: 0.88,
          wet: 0.55,
          pan: (Math.random() * 2 - 1) * 0.75,
        });
      });
      break;
    }

    case 'damage': {
      // Visceral low-end impact thump + dark brassy sting
      playSubDrop(eng, now, 148 * p, 34, 0.3, 0.34, 0);
      playNoise(eng, now, {
        dur: 0.19,
        gain: 0.2,
        filterType: 'bandpass',
        startFreq: 860 * p,
        endFreq: 210,
        q: 1.3,
        attack: 0.003,
        dry: 1.0,
        wet: 0.24,
      });
      // Dark brassy sting (ominous minor-second / low fifth cluster)
      const brassVoices = [
        { f: 110.0, detune: -6, pan: -0.22, g: 0.095 },
        { f: 146.83, detune: 5, pan: 0.22, g: 0.085 },
        { f: 155.56, detune: -4, pan: 0.0, g: 0.075 },
      ];
      brassVoices.forEach((bv) => {
        playTone(eng, now, {
          type: 'sawtooth',
          startFreq: bv.f * p,
          endFreq: bv.f * p * 0.96,
          dur: 0.32,
          gain: bv.g,
          delay: 0.015,
          attack: 0.012,
          detune: bv.detune,
          filterType: 'lowpass',
          filterStart: 1950,
          filterEnd: 300,
          filterQ: 2.2,
          dry: 0.95,
          wet: 0.38,
          pan: bv.pan,
        });
      });
      break;
    }

    case 'trigger': {
      // Iconic radiant anime-TCG trigger fanfare (sparkling FM bells + golden octave shimmer)
      playNoise(eng, now, {
        dur: 0.14,
        gain: 0.08,
        filterType: 'bandpass',
        startFreq: 2200 * p,
        endFreq: 6200 * p,
        q: 2.4,
        attack: 0.015,
        dry: 0.85,
        wet: 0.5,
      });
      const notes = [
        { f: 523.25, d: 0.0, dur: 0.28, g: 0.09, pan: -0.3 },
        { f: 659.25, d: 0.055, dur: 0.3, g: 0.095, pan: -0.1 },
        { f: 783.99, d: 0.11, dur: 0.34, g: 0.1, pan: 0.15 },
        { f: 987.77, d: 0.165, dur: 0.36, g: 0.085, pan: 0.3 },
        { f: 1046.5, d: 0.215, dur: 0.58, g: 0.115, pan: 0.0 },
      ];
      notes.forEach((n) => {
        playFm(eng, now, {
          carrierFreq: n.f * p,
          modRatio: 2.0,
          modIndex: 1.4,
          modDecay: 0.12,
          dur: n.dur,
          gain: n.g,
          delay: n.d,
          attack: 0.003,
          dry: 0.85,
          wet: 0.65,
          pan: n.pan,
        });
      });
      // Golden octave shimmer (C7 + G6)
      playFm(eng, now, {
        carrierFreq: 2093.0 * p,
        modRatio: 3.0,
        modIndex: 1.1,
        modDecay: 0.18,
        dur: 0.62,
        gain: 0.06,
        delay: 0.225,
        attack: 0.012,
        dry: 0.7,
        wet: 0.85,
        pan: -0.25,
      });
      playFm(eng, now, {
        carrierFreq: 1567.98 * p,
        modRatio: 2.0,
        modIndex: 0.9,
        modDecay: 0.18,
        dur: 0.58,
        gain: 0.05,
        delay: 0.24,
        attack: 0.015,
        dry: 0.7,
        wet: 0.85,
        pan: 0.25,
      });
      break;
    }

    case 'excard': {
      // Grand ~1.6s signature awakening:
      // Phase A (0.00–0.42s): Rising arcane charge sweep
      playNoise(eng, now, {
        dur: 0.42,
        gain: 0.15,
        filterType: 'bandpass',
        startFreq: 380 * p,
        endFreq: 5600 * p,
        q: 2.6,
        attack: 0.06,
        dry: 0.85,
        wet: 0.55,
      });
      playFm(eng, now, {
        carrierFreq: 130.81 * p,
        carrierEndFreq: 523.25 * p,
        modRatio: 1.5,
        modIndex: 2.2,
        modDecay: 0.4,
        dur: 0.43,
        gain: 0.1,
        attack: 0.05,
        dry: 0.85,
        wet: 0.5,
      });

      // Phase B (0.42s): Massive bass drop & golden impact
      playSubDrop(eng, now, 155 * p, 28, 0.78, 0.38, 0.42);
      playNoise(eng, now, {
        dur: 0.36,
        gain: 0.22,
        filterType: 'lowpass',
        startFreq: 1600 * p,
        endFreq: 200,
        delay: 0.42,
        attack: 0.004,
        dry: 0.95,
        wet: 0.45,
      });
      playFm(eng, now, {
        carrierFreq: 261.63 * p,
        modRatio: 1.414,
        modIndex: 3.8,
        modDecay: 0.25,
        dur: 0.85,
        gain: 0.11,
        delay: 0.42,
        attack: 0.003,
        dry: 0.8,
        wet: 0.75,
      });

      // Phase C (0.44s–1.62s): Heroic stereo Cmaj9 orchestral synth chord
      const chord = [
        { f: 130.81, type: 'sawtooth' as OscillatorType, g: 0.075, pan: -0.45, detune: -6 },
        { f: 196.0, type: 'sawtooth' as OscillatorType, g: 0.07, pan: 0.45, detune: 6 },
        { f: 261.63, type: 'triangle' as OscillatorType, g: 0.085, pan: -0.28, detune: -3 },
        { f: 329.63, type: 'triangle' as OscillatorType, g: 0.078, pan: 0.28, detune: 3 },
        { f: 392.0, type: 'sawtooth' as OscillatorType, g: 0.06, pan: -0.15, detune: -4 },
        { f: 493.88, type: 'sine' as OscillatorType, g: 0.065, pan: 0.18, detune: 0 },
        { f: 587.33, type: 'sine' as OscillatorType, g: 0.06, pan: -0.35, detune: 4 },
        { f: 783.99, type: 'sine' as OscillatorType, g: 0.055, pan: 0.35, detune: -4 },
      ];
      chord.forEach((v, i) => {
        playTone(eng, now, {
          type: v.type,
          startFreq: v.f * p,
          dur: 1.18,
          gain: v.g,
          delay: 0.43 + i * 0.015,
          attack: 0.07,
          detune: v.detune,
          filterType: v.type === 'sawtooth' ? 'lowpass' : undefined,
          filterStart: 2800,
          filterEnd: 950,
          dry: 0.72,
          wet: 0.85,
          pan: v.pan,
        });
      });

      // Phase D (0.56s–1.48s): Glittering crystal stardust sparkles
      const sparkles = [1318.5, 1568.0, 1975.5, 2093.0, 2349.3, 2637.0, 3135.9, 2093.0, 2637.0];
      sparkles.forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * p,
          modRatio: 3.0,
          modIndex: 1.3,
          modDecay: 0.08,
          dur: 0.28,
          gain: 0.044 * (1 - i * 0.05),
          delay: 0.56 + i * 0.088,
          attack: 0.004,
          dry: 0.65,
          wet: 0.9,
          pan: (i % 2 === 0 ? -1 : 1) * (0.25 + (i % 3) * 0.22),
        });
      });
      break;
    }

    case 'excard_glass': {
      // Mirror cracking: a dry snap, then scattered high splinters
      playNoise(eng, now, { dur: 0.16, gain: 0.2, filterType: 'highpass', startFreq: 3200 * p, endFreq: 7000, attack: 0.002, dry: 0.9, wet: 0.5 });
      [2093, 2793.8, 3520, 4186, 3135.9, 4698.6].forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * p,
          modRatio: 2.76,
          modIndex: 1.8,
          modDecay: 0.05,
          dur: 0.24,
          gain: 0.04,
          delay: 0.01 + i * 0.035,
          attack: 0.002,
          dry: 0.7,
          wet: 0.85,
          pan: (i % 2 ? 1 : -1) * 0.5,
        });
      });
      break;
    }

    case 'excard_blade': {
      // Heavy sword driven into the ground: ringing steel over a thud
      playFm(eng, now, { carrierFreq: 880 * p, modRatio: 1.414, modIndex: 4.2, modDecay: 0.18, dur: 0.6, gain: 0.09, attack: 0.002, dry: 0.8, wet: 0.7 });
      playFm(eng, now, { carrierFreq: 1318.5 * p, modRatio: 2.4, modIndex: 2.2, modDecay: 0.1, dur: 0.4, gain: 0.05, attack: 0.002, dry: 0.7, wet: 0.8 });
      playNoise(eng, now, { dur: 0.2, gain: 0.18, filterType: 'lowpass', startFreq: 1400 * p, endFreq: 180, attack: 0.003, dry: 1, wet: 0.25 });
      playSubDrop(eng, now, 130 * p, 38, 0.32, 0.26);
      break;
    }

    case 'excard_chime': {
      // Music box phrase over a soft clock tick
      [1046.5, 1318.5, 1568, 2093, 1760, 1568].forEach((f, i) => {
        playFm(eng, now, { carrierFreq: f, modRatio: 3, modIndex: 1.1, modDecay: 0.09, dur: 0.7, gain: 0.05, delay: i * 0.085, attack: 0.003, dry: 0.7, wet: 0.9, pan: (i % 2 ? 1 : -1) * 0.35 });
      });
      playNoise(eng, now, { dur: 0.05, gain: 0.14, filterType: 'bandpass', startFreq: 2600 * p, endFreq: 1500, q: 6, attack: 0.001, dry: 1, wet: 0.3 });
      break;
    }

    case 'excard_slash': {
      // Blade whoosh, then a thin ring of steel
      playNoise(eng, now, { dur: 0.22, gain: 0.3, filterType: 'bandpass', startFreq: 900 * p, endFreq: 6800, q: 1.4, attack: 0.02, dry: 1, wet: 0.35 });
      [2637, 3951].forEach((f, i) => {
        playFm(eng, now, { carrierFreq: f * p, modRatio: 1.41, modIndex: 1.6, modDecay: 0.12, dur: 0.55, gain: 0.045, delay: 0.05 + i * 0.015, attack: 0.002, dry: 0.7, wet: 0.8, pan: i ? 0.4 : -0.4 });
      });
      break;
    }

    case 'excard_maw': {
      // Low growl and a wet crunch
      for (const [startFreq, gain] of [
        [74, 0.16],
        [78.5, 0.13],
      ]) {
        playTone(eng, now, { type: 'sawtooth', startFreq: startFreq * p, endFreq: 40 * p, dur: 0.55, gain, attack: 0.04, filterType: 'lowpass', filterStart: 900, filterEnd: 160, filterQ: 4, dry: 0.9, wet: 0.45 });
      }
      for (const delay of [0, 0.05, 0.11]) {
        playNoise(eng, now, { dur: 0.09, gain: 0.17, filterType: 'bandpass', startFreq: 1500 * p, endFreq: 320, q: 2.2, delay, attack: 0.002, dry: 1, wet: 0.3 });
      }
      playSubDrop(eng, now, 110 * p, 28, 0.5, 0.3);
      break;
    }

    case 'excard_revert': {
      // Ethereal descending glass-harp power-down
      playNoise(eng, now, {
        dur: 0.55,
        gain: 0.09,
        filterType: 'bandpass',
        startFreq: 3200 * p,
        endFreq: 420 * p,
        q: 2.2,
        attack: 0.04,
        dry: 0.75,
        wet: 0.7,
      });
      const desc = [783.99, 659.25, 587.33, 493.88, 392.0, 261.63];
      desc.forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * p,
          carrierEndFreq: f * p * 0.97,
          modRatio: 2.0,
          modIndex: 0.95,
          modDecay: 0.16,
          dur: 0.44 + i * 0.05,
          gain: 0.068 - i * 0.005,
          delay: i * 0.082,
          attack: 0.018,
          dry: 0.7,
          wet: 0.85,
          pan: 0.35 - (i / (desc.length - 1)) * 0.7,
        });
      });
      break;
    }

    case 'phase': {
      // Crisp cyber-anime holographic banner swoosh + sleek two-tone glass chime
      playNoise(eng, now, {
        dur: 0.17,
        gain: 0.12,
        filterType: 'bandpass',
        startFreq: 950 * p,
        midFreq: 4800 * p,
        endFreq: 1850 * p,
        q: 2.6,
        attack: 0.014,
        dry: 0.95,
        wet: 0.35,
      });
      // Sleek two-tone glass chime (A5 -> E6)
      playFm(eng, now, {
        carrierFreq: 880 * p,
        modRatio: 2.0,
        modIndex: 0.95,
        modDecay: 0.08,
        dur: 0.22,
        gain: 0.075,
        delay: 0.032,
        attack: 0.003,
        dry: 0.88,
        wet: 0.55,
        pan: -0.18,
      });
      playFm(eng, now, {
        carrierFreq: 1318.51 * p,
        modRatio: 2.0,
        modIndex: 0.85,
        modDecay: 0.11,
        dur: 0.3,
        gain: 0.07,
        delay: 0.098,
        attack: 0.003,
        dry: 0.85,
        wet: 0.62,
        pan: 0.18,
      });
      break;
    }

    case 'awaken': {
      // Uplifting crystalline untap chime (A5 -> C#6 -> E6)
      playNoise(eng, now, {
        dur: 0.11,
        gain: 0.06,
        filterType: 'highpass',
        startFreq: 3800 * p,
        q: 1.4,
        attack: 0.01,
        dry: 0.85,
        wet: 0.4,
      });
      const triad = [880.0, 1108.73, 1318.51];
      triad.forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * p,
          modRatio: 3.0,
          modIndex: 1.05,
          modDecay: 0.09,
          dur: 0.28 + i * 0.05,
          gain: 0.062,
          delay: i * 0.044,
          attack: 0.003,
          dry: 0.82,
          wet: 0.65,
          pan: (i - 1) * 0.25,
        });
      });
      break;
    }

    case 'vengeance': {
      // Ominous dark tritone swell + sharp metallic greatsword unsheathe ("sching!")
      const tritone = [
        { f: 73.42, pan: -0.35, g: 0.095, detune: -5 }, // D2
        { f: 103.83, pan: 0.35, g: 0.088, detune: 5 }, // Ab2 (tritone)
        { f: 146.83, pan: -0.18, g: 0.072, detune: -3 }, // D3
        { f: 207.65, pan: 0.18, g: 0.065, detune: 4 }, // Ab3
      ];
      tritone.forEach((v) => {
        playTone(eng, now, {
          type: 'sawtooth',
          startFreq: v.f * p,
          endFreq: v.f * p * 0.95,
          dur: 0.78,
          gain: v.g,
          attack: 0.12,
          detune: v.detune,
          filterType: 'lowpass',
          filterStart: 280,
          filterEnd: 1450,
          filterQ: 2.5,
          dry: 0.88,
          wet: 0.65,
          pan: v.pan,
        });
      });
      // Sharp metallic greatsword unsheathe ("sching!")
      playNoise(eng, now, {
        dur: 0.24,
        gain: 0.16,
        filterType: 'bandpass',
        startFreq: 1900 * p,
        endFreq: 7200 * p,
        q: 6.2,
        delay: 0.16,
        attack: 0.015,
        dry: 0.95,
        wet: 0.55,
      });
      playFm(eng, now, {
        carrierFreq: 1480 * p,
        carrierEndFreq: 2020 * p,
        modRatio: 2.756,
        modIndex: 2.8,
        modDecay: 0.16,
        dur: 0.42,
        gain: 0.095,
        delay: 0.175,
        attack: 0.012,
        dry: 0.88,
        wet: 0.72,
      });
      playTone(eng, now, {
        type: 'sine',
        startFreq: 2960 * p,
        endFreq: 3120 * p,
        dur: 0.34,
        gain: 0.042,
        delay: 0.21,
        attack: 0.01,
        dry: 0.75,
        wet: 0.75,
      });
      break;
    }

    case 'vengeance_impale': {
      // Whistling blade plunge -> thunderous metallic anvil-clang + sub-bass shockwave + crimson glass shatter
      // 1. Whistling blade plunge (0.00–0.13s)
      playNoise(eng, now, {
        dur: 0.13,
        gain: 0.17,
        filterType: 'bandpass',
        startFreq: 5400 * p,
        endFreq: 950 * p,
        q: 4.5,
        attack: 0.008,
        dry: 1.0,
        wet: 0.28,
      });
      playFm(eng, now, {
        carrierFreq: 1850 * p,
        carrierEndFreq: 310 * p,
        modRatio: 1.5,
        modIndex: 1.6,
        modDecay: 0.1,
        dur: 0.13,
        gain: 0.1,
        attack: 0.004,
        dry: 1.0,
        wet: 0.25,
      });

      // 2. Thunderous sub-bass shockwave (0.115s)
      playSubDrop(eng, now, 160 * p, 26, 0.68, 0.42, 0.115);
      playNoise(eng, now, {
        dur: 0.46,
        gain: 0.26,
        filterType: 'lowpass',
        startFreq: 1100 * p,
        endFreq: 120,
        q: 1.1,
        delay: 0.115,
        attack: 0.004,
        dry: 1.0,
        wet: 0.42,
      });

      // 3. Heavy metallic anvil-clang (inharmonic steel partials)
      const anvil = [
        { f: 318, ratio: 1.414, idx: 5.5, dur: 0.68, g: 0.16, pan: -0.2 },
        { f: 692, ratio: 2.756, idx: 4.2, dur: 0.54, g: 0.125, pan: 0.2 },
        { f: 1210, ratio: 1.732, idx: 3.4, dur: 0.44, g: 0.09, pan: 0.0 },
      ];
      anvil.forEach((a) => {
        playFm(eng, now, {
          carrierFreq: a.f * p,
          modRatio: a.ratio,
          modIndex: a.idx,
          modDecay: 0.15,
          dur: a.dur,
          gain: a.g,
          delay: 0.118,
          attack: 0.0015,
          dry: 0.95,
          wet: 0.68,
          pan: a.pan,
        });
      });

      // 4. Crimson glass shatter cascade (0.14–0.46s)
      playNoise(eng, now, {
        dur: 0.2,
        gain: 0.16,
        filterType: 'highpass',
        startFreq: 4800,
        q: 1.0,
        delay: 0.135,
        attack: 0.003,
        dry: 0.9,
        wet: 0.55,
      });
      const crimsonShards = [1820, 3150, 2490, 4380, 2940, 5120, 2110, 3760, 4690, 3340];
      crimsonShards.forEach((f, i) => {
        playFm(eng, now, {
          carrierFreq: f * pitchJitter(0.08),
          modRatio: 2.756,
          modIndex: 2.4,
          modDecay: 0.045,
          dur: 0.08 + Math.random() * 0.08,
          gain: 0.062 * (1 - i * 0.065),
          delay: 0.14 + i * 0.028 + Math.random() * 0.015,
          attack: 0.001,
          dry: 0.85,
          wet: 0.62,
          pan: (Math.random() * 2 - 1) * 0.8,
        });
      });
      break;
    }
  }
}
