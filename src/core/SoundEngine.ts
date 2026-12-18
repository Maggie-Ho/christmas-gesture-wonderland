import { makeScore } from './christmasScores';

export type Sound = 'hover' | 'portal' | 'sparkle' | 'return' | 'musicbox' | 'bell'
  | 'sleighWhoosh' | 'giftPop' | 'stockingBoing' | 'galaxyMorph' | 'carouselChime';
export type AmbienceMode = 'hub' | 'tree' | 'village' | 'gift' | 'aurora' | 'fireside' | 'carousel';

interface Instrument {
  wave: OscillatorType;
  partials: readonly (readonly [ratio: number, gain: number])[];
  attack: number;
  decay: number;
}

interface Voice {
  stop: (at: number) => void;
}

interface Mix {
  bus: GainNode;
  voices: Set<Voice>;
  retired: boolean;
}

interface Track {
  mix: Mix;
  mode: AmbienceMode;
  score: ReturnType<typeof makeScore>;
  startedAt: number;
  loopStart: number;
  index: number;
}

const masterLevel = .67;
const musicLevel = .38;
const crossfade = .82;
const lookahead = .18;
const silence = .0001;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const celesta: Instrument = { wave: 'sine', partials: [[2.01, .24], [3.02, .056]], attack: .009, decay: 1.08 };
const musicBox: Instrument = { wave: 'sine', partials: [[2, .19], [4.17, .09]], attack: .006, decay: .83 };
const glockenspiel: Instrument = { wave: 'sine', partials: [[2.76, .21], [5.38, .082]], attack: .005, decay: .76 };
const harpsichord: Instrument = { wave: 'triangle', partials: [[2, .27], [3, .13]], attack: .005, decay: .55 };
const harp: Instrument = { wave: 'triangle', partials: [[2.01, .16]], attack: .008, decay: 1.06 };
const iceHarp: Instrument = { wave: 'sine', partials: [[2.002, .31], [3.96, .12]], attack: .028, decay: 1.54 };
const wood: Instrument = { wave: 'triangle', partials: [[2, .072], [3.47, .042]], attack: .012, decay: .72 };
const brass: Instrument = { wave: 'triangle', partials: [[2, .24], [3.003, .19]], attack: .070, decay: 1.02 };
const pad: Instrument = { wave: 'sine', partials: [[1.004, .40], [2.01, .15]], attack: .47, decay: 2.8 };
const sleighBell: Instrument = { wave: 'sine', partials: [[2.52, .55], [4.11, .23]], attack: .003, decay: .29 };
const melodies: Record<AmbienceMode, Instrument> = {
  hub: celesta, tree: musicBox, village: glockenspiel, gift: harpsichord,
  aurora: iceHarp, fireside: wood, carousel: musicBox
};

export class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private shimmer: GainNode | null = null;
  private effects: Mix | null = null;
  private track: Track | null = null;
  private noise: AudioBuffer | null = null;
  private rumble: AudioBuffer | null = null;
  private masterRamp = { from: 0, target: 0, start: 0, end: 0 };
  private readonly nodes: AudioNode[] = [];
  private readonly mixes = new Set<Mix>();
  private readonly listeners = new AbortController();
  private ambienceMode: AmbienceMode = 'hub';
  private timer: ReturnType<typeof setInterval> | null = null;
  private started = false;
  private disposed = false;
  private isMuted = false;

  constructor() {
    const options = { signal: this.listeners.signal, capture: true };
    globalThis.window?.addEventListener('pointerdown', this.unlock, options);
    globalThis.window?.addEventListener('click', this.unlock, options);
    globalThis.window?.addEventListener('keydown', this.unlock, options);
  }

  start() {
    this.started = true;
    this.unlock();
  }

  get muted() { return this.isMuted; }

  set muted(muted: boolean) {
    if (muted === this.isMuted || this.disposed) return;
    this.isMuted = muted;
    const { context } = this;
    if (muted) {
      this.stopTimer();
      if (context) {
        const end = this.fadeMaster(context, 0, .055);
        for (const mix of this.mixes) {
          if (mix === this.effects) {
            for (const voice of mix.voices) voice.stop(end);
          } else {
            this.retire(mix, end);
          }
        }
        this.track = null;
      }
    } else {
      if (context) this.fadeMaster(context, masterLevel, .18);
      this.unlock();
    }
  }

  toggle() {
    this.muted = !this.muted;
    return this.muted;
  }

  setAmbience(mode: AmbienceMode) {
    if (mode === this.ambienceMode) return;
    this.ambienceMode = mode;
    if (this.context && !this.muted) this.changeTrack(this.context);
  }

  play(sound: Sound) {
    const { context, effects } = this;
    if (!context || !effects || this.muted || context.state !== 'running') return;
    const start = context.currentTime + .008;
    const cascade = (pitches: readonly number[], step: number, instrument: Instrument, level: number, delay = 0) => {
      pitches.forEach((pitch, i) => this.tone(effects, start + delay + i * step, pitch, instrument, level));
    };
    switch (sound) {
      case 'hover':
        cascade([79, 86], .049, celesta, .052);
        break;
      case 'portal':
        cascade([48, 55, 60, 64, 67, 72, 79], .065, iceHarp, .074);
        break;
      case 'sparkle':
        cascade([74, 81, 86, 90, 93], .036, glockenspiel, .065);
        break;
      case 'return':
        cascade([76, 72, 67, 60], .060, harp, .075);
        break;
      case 'musicbox': {
        const tune = [76, 76, 76, 76, 76, 76, 76, 79, 72, 74, 76];
        const rhythm = [0, 1, 2, 4, 5, 6, 8, 9, 10.5, 11, 12];
        tune.forEach((pitch, i) => this.tone(effects, start + rhythm[i] * .185, pitch, musicBox, .081));
        this.tone(effects, start, 60, wood, .051);
        this.tone(effects, start + .74, 55, wood, .045);
        break;
      }
      case 'bell':
        cascade([84, 88, 91, 96], .046, iceHarp, .082);
        break;
      case 'sleighWhoosh':
        this.noiseVoice(effects, start, .94, .27, 480, .78, [1680, 295], .27);
        [84, 91, 87, 93, 85, 89, 81, 86, 79].forEach((pitch, i) => {
          this.tone(effects, start + i * .074, pitch, sleighBell, .090 - i * .006, .31, [pitch + 1.2, pitch - 2.2]);
        });
        break;
      case 'giftPop':
        this.noiseVoice(effects, start, .094, .27, 2680, .7, [3700, 560]);
        cascade([60, 64, 67, 72, 76, 79, 84, 88], .033, harp, .100, .03);
        cascade([91, 88, 96], .069, glockenspiel, .064, .26);
        break;
      case 'stockingBoing':
        this.tone(effects, start, 53, wood, .21, .42, [71, 55, 64]);
        cascade([79, 86], .103, glockenspiel, .082, .17);
        break;
      case 'galaxyMorph':
        [45, 52, 57, 60, 64, 71].forEach((pitch, i) => {
          this.tone(effects, start + i * .092, pitch, pad, .067, 1.89);
        });
        this.noiseVoice(effects, start, 1.27, .062, 840, 1.12, [2820, 1300], .41);
        cascade([76, 81, 83, 88, 93], .111, iceHarp, .066, .34);
        break;
      case 'carouselChime':
        cascade([55, 62, 67, 71, 74], .042, brass, .084);
        cascade([79, 83, 86], .064, glockenspiel, .065, .18);
        break;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.listeners.abort();
    this.stopTimer();
    for (const mix of this.mixes) {
      for (const voice of mix.voices) voice.stop(0);
      mix.bus.disconnect();
      mix.voices.clear();
    }
    this.mixes.clear();
    for (const node of this.nodes) node.disconnect();
    this.nodes.length = 0;
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => undefined);
    this.context = this.master = this.shimmer = this.effects = this.track = this.noise = this.rumble = null;
  }

  private readonly unlock = () => {
    if (!this.started || this.disposed || this.muted || typeof AudioContext === 'undefined') return;
    const context = this.context ?? this.init();
    if (!this.track) this.changeTrack(context);
    if (context.state !== 'running') {
      void context.resume().then(this.tick).catch(() => undefined);
    }
    if (this.timer === null) this.timer = setInterval(this.tick, 67);
  };

  private init() {
    const context = this.context = new AudioContext();
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(context.destination);
    this.fadeMaster(context, masterLevel, .22);

    this.shimmer = context.createGain();
    const lowCut = context.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 340;
    this.shimmer.connect(lowCut);
    const echo = (seconds: number, cutoff: number, pan: number) => {
      const delay = context.createDelay(.9);
      delay.delayTime.value = seconds;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      filter.Q.value = .26;
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      const wet = context.createGain();
      wet.gain.value = .22;
      const feedback = context.createGain();
      feedback.gain.value = .43;
      delay.connect(filter).connect(stereo).connect(wet).connect(this.master!);
      filter.connect(feedback);
      this.nodes.push(delay, filter, stereo, wet, feedback);
      return { delay, feedback };
    };
    const left = echo(.217, 4370, -.72);
    const right = echo(.297, 3150, .72);
    lowCut.connect(left.delay);
    left.feedback.connect(right.delay);
    right.feedback.connect(left.delay);
    this.nodes.push(this.master, this.shimmer, lowCut);
    this.effects = this.makeMix(context, 1);
    this.noise = this.makeNoise(context, false);
    this.rumble = this.makeNoise(context, true);
    return context;
  }

  private fadeMaster(context: AudioContext, target: number, duration: number) {
    const now = context.currentTime;
    const { from, target: previous, start, end } = this.masterRamp;
    const progress = end > start ? Math.max(0, Math.min(1, (now - start) / (end - start))) : 1;
    const level = from + (previous - from) * progress;
    const gain = this.master!.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(target, now + duration);
    this.masterRamp = { from: level, target, start: now, end: now + duration };
    return now + duration;
  }

  private makeMix(context: AudioContext, level: number): Mix {
    const bus = context.createGain();
    bus.gain.value = level;
    bus.connect(this.master!);
    bus.connect(this.shimmer!);
    const mix = { bus, voices: new Set<Voice>(), retired: false };
    this.mixes.add(mix);
    return mix;
  }

  private retire(mix: Mix, end: number) {
    mix.retired = true;
    for (const voice of mix.voices) voice.stop(end);
    if (mix.voices.size === 0) this.disconnectMix(mix);
  }

  private disconnectMix(mix: Mix) {
    mix.bus.disconnect();
    this.mixes.delete(mix);
  }

  private changeTrack(context: AudioContext) {
    const now = context.currentTime;
    const previous = this.track;
    if (previous) {
      if (context.state === 'running') this.schedule(previous, now, now + crossfade);
      const gain = previous.mix.bus.gain;
      const progress = Math.min(1, (now - previous.startedAt) / crossfade);
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(musicLevel * progress, now);
      gain.linearRampToValueAtTime(0, now + crossfade);
      this.retire(previous.mix, now + crossfade);
    }
    const mix = this.makeMix(context, 0);
    mix.bus.gain.setValueAtTime(0, now);
    mix.bus.gain.linearRampToValueAtTime(musicLevel, now + crossfade);
    const mode = this.ambienceMode;
    this.track = { mix, mode, score: makeScore(mode), startedAt: now, loopStart: now + .045, index: 0 };
    if (mode === 'fireside') this.startHearth(context, mix, now + .01);
    this.tick();
  }

  private readonly tick = () => {
    if (!this.muted && this.context?.state === 'running' && this.track) {
      const now = this.context.currentTime;
      this.schedule(this.track, now, now + lookahead);
    }
  };

  private stopTimer() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(track: Track, now: number, until: number) {
    const { mix, mode, score } = track;
    const missedLoops = Math.floor((now - track.loopStart) / score.duration);
    if (missedLoops > 0) {
      track.loopStart += missedLoops * score.duration;
      track.index = 0;
    }
    let event = score.events[track.index];
    while (track.loopStart + event.offset < until) {
      const at = track.loopStart + event.offset;
      if (at >= now - .018) {
        const time = Math.max(at, now + .004);
        const { pitch, length } = event;
        switch (event.part) {
          case 'melody':
            this.tone(mix, time, pitch, melodies[mode], .118, length);
            break;
          case 'harp':
            this.tone(mix, time, pitch, mode === 'gift' ? harpsichord : harp, .042, length);
            break;
          case 'bass':
            this.tone(mix, time, pitch, wood, .083, length);
            break;
          case 'pad':
            this.tone(mix, time, pitch, pad, mode === 'aurora' ? .068 : .030, length);
            break;
          case 'jingle':
            this.tone(mix, time, pitch, sleighBell, .031, length);
            break;
          case 'crackle':
            this.noiseVoice(mix, time, length, .080 + Math.random() * .14, 1050 + Math.random() * 1800, .66);
            this.noiseVoice(mix, time + length * .36, length * .5, .11, 670, .57);
            break;
        }
      }
      track.index++;
      if (track.index === score.events.length) {
        track.index = 0;
        track.loopStart += score.duration;
      }
      event = score.events[track.index];
    }
  }

  private tone(mix: Mix, start: number, pitch: number, instrument: Instrument,
    level: number, length?: number, bend?: readonly number[]) {
    const context = this.context!;
    const envelope = context.createGain();
    const { wave, partials, attack } = instrument;
    const tail = length === undefined ? instrument.decay : Math.max(attack + .07, length * .81 + instrument.decay * .45);
    envelope.gain.setValueAtTime(silence, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(level * .47, start + attack + (tail - attack) * .32);
    envelope.gain.exponentialRampToValueAtTime(silence, start + tail);
    envelope.connect(mix.bus);

    const sources: OscillatorNode[] = [];
    const nodes: AudioNode[] = [envelope];
    for (const [i, [ratio, amount]] of ([[1, 1], ...partials] as const).entries()) {
      const oscillator = context.createOscillator();
      oscillator.type = i === 0 ? wave : 'sine';
      oscillator.frequency.value = hz(pitch) * ratio;
      if (bend) {
        oscillator.frequency.setValueAtTime(hz(bend[0]) * ratio, start);
        for (let j = 1; j < bend.length; j++) {
          oscillator.frequency.exponentialRampToValueAtTime(hz(bend[j]) * ratio, start + tail * .25 * j);
        }
      }
      if (i === 0) oscillator.connect(envelope);
      else {
        const overtone = context.createGain();
        overtone.gain.setValueAtTime(amount, start);
        overtone.gain.exponentialRampToValueAtTime(.006, start + tail * .68);
        oscillator.connect(overtone).connect(envelope);
        nodes.push(overtone);
      }
      oscillator.start(start);
      sources.push(oscillator);
    }
    this.trackVoice(mix, sources, nodes, start + tail + .015);
  }

  private noiseVoice(mix: Mix, start: number, tail: number, level: number, frequency: number,
    q: number, sweep?: readonly [peak: number, end: number], attack = .005) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, start);
    if (sweep) {
      filter.frequency.exponentialRampToValueAtTime(sweep[0], start + tail * .47);
      filter.frequency.exponentialRampToValueAtTime(sweep[1], start + tail);
    }
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(silence, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(silence, start + tail);
    source.connect(filter).connect(envelope).connect(mix.bus);
    source.start(start, Math.random() * 2);
    this.trackVoice(mix, [source], [filter, envelope], start + tail + .01);
  }

  private makeNoise(context: AudioContext, brown: boolean) {
    const buffer = context.createBuffer(1, 4 * context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let rumble = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1;
      rumble = (rumble + white * .038) * .989;
      samples[i] = brown ? rumble * 2.2 : white;
    }
    if (brown) {
      const overlap = Math.round(context.sampleRate * .12);
      const tailStart = samples.length - overlap;
      for (let i = 0; i < overlap; i++) {
        const blend = i / overlap;
        samples[tailStart + i] = samples[tailStart + i] * (1 - blend) + samples[i] * blend;
      }
    }
    return buffer;
  }

  private startHearth(context: AudioContext, mix: Mix, at: number) {
    const source = context.createBufferSource();
    source.buffer = this.rumble;
    source.loop = true;
    source.loopStart = .12;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 155;
    low.Q.value = .52;
    const level = context.createGain();
    level.gain.value = .23;
    source.connect(low).connect(level).connect(mix.bus);
    source.start(at, .12);
    this.trackVoice(mix, [source], [low, level]);
  }

  private trackVoice(mix: Mix, sources: AudioScheduledSourceNode[], nodes: AudioNode[], end = Infinity) {
    let stopAt = Infinity;
    const release = () => {
      sources[0].onended = null;
      for (const node of [...sources, ...nodes]) node.disconnect();
      mix.voices.delete(voice);
      if (!this.disposed && mix.retired && mix.voices.size === 0) this.disconnectMix(mix);
    };
    const voice: Voice = {
      stop: at => {
        if (at < stopAt) {
          stopAt = at;
          for (const source of sources) source.stop(at);
        }
        if (this.disposed) release();
      }
    };
    mix.voices.add(voice);
    sources[0].onended = release;
    voice.stop(end);
  }
}
