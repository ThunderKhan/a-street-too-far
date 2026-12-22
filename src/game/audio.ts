/**
 * Original Web Audio soundscape for A Street Too Far
 * Everything is synthesised live: no samples, no external audio downloads.
 */

import { LANDMARKS, CHAI_STALL } from './worldData';
import { scoreBeat, SCORE_LENGTH, safeLevel } from './streetScore';

export interface VehicleAudioState {
  engineOn: boolean;
  speedNorm: number; // 0..1
  throttle: number; // 0..1
  braking: number; // 0..1
  skid: number; // 0..1
  roughness: number; // 0..1
}

export interface AmbientAudioState {
  x: number;
  z: number;
  heading: number;
  commerce: number; // 0 (quiet residential) .. 1 (bazaar)
  urgency: number; // 0..1
  night: boolean;
  autos: { x: number; z: number; speed: number }[];
}

const MIDI = (semi: number) => 196 * Math.pow(2, semi / 12); // base G3

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private worldGain!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;

  // scooter layer
  private engOsc!: OscillatorNode;
  private engOsc2!: OscillatorNode;
  private engFilter!: BiquadFilterNode;
  private engEnv!: GainNode;
  private engLfo!: OscillatorNode;
  private tireGain!: GainNode;
  private tireFilter!: BiquadFilterNode;
  private skidGain!: GainNode;

  // music
  private nextStep = 0;
  private step = 0;
  private urgency = 0;
  private lastSuccess = -Infinity;
  private lastHorn = -Infinity;
  private lastLandmark = -Infinity;
  // A separate bus ducks only environmental audio while a contact speaks.
  // The ringtone and the wedding's story cue remain readable.
  private sceneGain!: GainNode;
  private duckGain!: GainNode;
  private handleVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
    // The next trusted pointer/key gesture resumes sound, not tab focus alone.
  };

  // spatial scene
  private panners: Record<string, PannerNode> = {};
  private chaiGain!: GainNode;
  private weddingGain!: GainNode;
  private autoOsc!: OscillatorNode;
  private autoOsc2!: OscillatorNode;
  private autoFilter!: BiquadFilterNode;
  private autoAM!: GainNode;
  private autoGain!: GainNode;
  private autoPanner!: PannerNode;
  private autoLfo!: OscillatorNode;

  // scheduling
  private tChaiClink = 1.5;
  private templeBell = 3;
  private templeBell2 = 2;
  private tSchoolBell = 5;
  private tHammer = 0.5;
  private tBakeryBell = 2.5;
  private tWeddingNext = 0;
  private weddingStep = 0;
  private tDog = 6;
  private tBird = 2;
  private tFarHorn = 7;
  private tPassingScooter = 8;
  private tKids = 5;
  private tUtensils = 9;
  private windGain!: GainNode;
  private rainBed!: GainNode;
  private spray!: GainNode;
  private trafficGain!: GainNode;
  private birdsBed!: GainNode;
  private nightTime = false;

  private volumes = { master: 0.8, music: 0.55, sfx: 0.8 };
  private muted = false;
  private paused = false;
  private musicTimer: number | null = null;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Must be called from a user gesture. Safe to call more than once. */
  init(): void {
    if (this.ctx) {
      if (!document.hidden && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    // master chain
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volumes.master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;
    this.master.connect(comp).connect(ctx.destination);
    this.worldGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sceneGain = ctx.createGain();
    this.duckGain = ctx.createGain();
    this.worldGain.connect(this.master);
    this.sceneGain.connect(this.worldGain);
    this.musicGain.connect(this.duckGain).connect(this.master);
    this.applyMix();

    // noise buffer
    const len = Math.floor(ctx.sampleRate * 2.5);
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = nb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.7 + white * 0.3;
      data[i] = white * 0.7 + last * 0.5;
    }
    this.noise = nb;

    this.buildScooter();
    this.buildBeds();
    this.buildSpatial();
    this.nextStep = ctx.currentTime + 0.2;
    this.tWeddingNext = ctx.currentTime + 0.8;
    // start music even in title (quiet ambient scene)
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 60);
    document.addEventListener('visibilitychange', this.handleVisibility);
    void ctx.resume().catch(() => {});
  }

  dispose(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    document.removeEventListener('visibilitychange', this.handleVisibility);
    try { void this.ctx?.close(); } catch { /* already closed */ }
    this.ctx = null;
  }

  setVolumes(v: Partial<{ master: number; music: number; sfx: number }>): void {
    for (const key of ['master', 'music', 'sfx'] as const) {
      const level = v[key];
      if (typeof level === 'number') this.volumes[key] = safeLevel(level, this.volumes[key]);
    }
    this.applyMix();
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.applyMix();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyMix();
  }

  private applyMix(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted || this.paused ? 0 : this.volumes.master, t, this.paused ? 0.05 : 0.035);
    this.worldGain.gain.setTargetAtTime(this.volumes.sfx, t, 0.04);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.73, t, 0.04);
  }

  /* ---------------------------------------------------------------- */
  /* Scooter                                                           */
  /* ---------------------------------------------------------------- */

  private clearForCue(seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    for (const [param, level] of [[this.duckGain.gain, 0.38], [this.sceneGain.gain, 0.6]] as const) {
      const from = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(from, t);
      param.setTargetAtTime(level, t, 0.035);
      param.setTargetAtTime(1, t + seconds, 0.22);
    }
  }

  private buildScooter(): void {
    const ctx = this.ctx!;
    const env = ctx.createGain();
    env.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;
    const am = ctx.createGain();
    am.gain.value = 0.72;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.24;
    lfo.connect(lfoGain).connect(am.gain);
    lfo.start();
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 62;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = 125;
    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    o1.connect(filter);
    o2.connect(g2).connect(filter);
    filter.connect(am).connect(env).connect(this.sceneGain);
    o1.start();
    o2.start();
    this.engOsc = o1;
    this.engOsc2 = o2;
    this.engFilter = filter;
    this.engEnv = env;
    this.engLfo = lfo;

    // tyres
    const tyreSrc = ctx.createBufferSource();
    tyreSrc.buffer = this.noise;
    tyreSrc.loop = true;
    const tf = ctx.createBiquadFilter();
    tf.type = 'bandpass';
    tf.frequency.value = 920;
    tf.Q.value = 0.75;
    const tg = ctx.createGain();
    tg.gain.value = 0;
    tyreSrc.connect(tf).connect(tg).connect(this.sceneGain);
    tyreSrc.start();
    this.tireFilter = tf;
    this.tireGain = tg;

    // skid / scrape
    const skSrc = ctx.createBufferSource();
    skSrc.buffer = this.noise;
    skSrc.loop = true;
    const sf = ctx.createBiquadFilter();
    sf.type = 'bandpass';
    sf.frequency.value = 2600;
    sf.Q.value = 0.9;
    const sg = ctx.createGain();
    sg.gain.value = 0;
    skSrc.connect(sf).connect(sg).connect(this.sceneGain);
    skSrc.start();
    this.skidGain = sg;
  }

  private buildBeds(): void {
    const ctx = this.ctx!;
    const mkNoise = (type: BiquadFilterType, freq: number, q: number, gain: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(f).connect(g).connect(this.sceneGain);
      src.start();
      return g;
    };
    this.windGain = mkNoise('lowpass', 320, 0.25, 0.018);
    this.rainBed = mkNoise("bandpass", 3200, .48, 0);
    this.spray = mkNoise("bandpass", 1450, .72, 0);
    this.trafficGain = mkNoise('lowpass', 190, 0.35, 0.012);
    this.birdsBed = mkNoise('bandpass', 4600, 0.8, 0.008);
    // slow wind/phrase modulation
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 0.007;
    lfo.connect(lg).connect(this.windGain.gain);
    lfo.start();
  }

  private buildSpatial(): void {
    const ctx = this.ctx!;
    const mkPanner = (x: number, z: number, ref = 4, roll = 1.55) => {
      const p = ctx.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = ref;
      p.maxDistance = 120;
      p.rolloffFactor = roll;
      this.setPos(p, x, 1.4, z);
      p.connect(this.sceneGain);
      return p;
    };
    this.panners.chai = mkPanner(CHAI_STALL.x, CHAI_STALL.z, 3, 1.8);
    this.panners.temple = mkPanner(LANDMARKS.temple.position.x, LANDMARKS.temple.position.z, 5, 1.5);
    this.panners.school = mkPanner(LANDMARKS.school.position.x, LANDMARKS.school.position.z, 5, 1.5);
    this.panners.wedding = mkPanner(LANDMARKS.wedding_venue.position.x, LANDMARKS.wedding_venue.position.z, 4, 1.45);
    this.panners.construction = mkPanner(LANDMARKS.construction_site.position.x, LANDMARKS.construction_site.position.z, 4, 1.7);
    this.panners.bakery = mkPanner(LANDMARKS.bakery.position.x, LANDMARKS.bakery.position.z, 3, 1.8);

    // chai kettle simmer
    const chai = ctx.createBufferSource();
    chai.buffer = this.noise;
    chai.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 1.4;
    this.chaiGain = ctx.createGain();
    this.chaiGain.gain.value = 0.16;
    chai.connect(bp).connect(this.chaiGain).connect(this.panners.chai);
    chai.start();
    // little bubbling modulation
    const blfo = ctx.createOscillator();
    blfo.frequency.value = 7.3;
    const bg = ctx.createGain();
    bg.gain.value = 0.06;
    blfo.connect(bg).connect(this.chaiGain.gain);
    blfo.start();

    // wedding shehnai-ish layer panner (melody routed into panner)
    this.weddingGain = ctx.createGain();
    this.weddingGain.gain.value = 1;
    this.weddingGain.connect(this.panners.wedding);

    // auto-rickshaw engine (nearest moving auto)
    this.autoOsc = ctx.createOscillator();
    this.autoOsc.type = 'sawtooth';
    this.autoOsc.frequency.value = 46;
    this.autoOsc2 = ctx.createOscillator();
    this.autoOsc2.type = 'square';
    this.autoOsc2.frequency.value = 92;
    this.autoFilter = ctx.createBiquadFilter();
    this.autoFilter.type = 'lowpass';
    this.autoFilter.frequency.value = 380;
    this.autoFilter.Q.value = 1.2;
    this.autoAM = ctx.createGain();
    this.autoAM.gain.value = 0.5;
    this.autoLfo = ctx.createOscillator();
    this.autoLfo.type = 'square';
    this.autoLfo.frequency.value = 16;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.35;
    this.autoLfo.connect(lfoAmt).connect(this.autoAM.gain);
    this.autoLfo.start();
    const g2 = ctx.createGain();
    g2.gain.value = 0.3;
    this.autoOsc.connect(this.autoFilter);
    this.autoOsc2.connect(g2).connect(this.autoFilter);
    this.autoFilter.connect(this.autoAM);
    this.autoPanner = mkPanner(0, -100, 4, 1.4);
    this.autoGain = ctx.createGain();
    this.autoGain.gain.value = 0;
    this.autoAM.connect(this.autoGain).connect(this.autoPanner);
    this.autoOsc.start();
    this.autoOsc2.start();
  }

  private setPos(p: PannerNode | AudioListener, x: number, y: number, z: number): void {
    try {
      if (p instanceof AudioListener) {
        p.positionX.value = x;
        p.positionY.value = y;
        p.positionZ.value = z;
      } else {
        p.positionX.value = x;
        p.positionY.value = y;
        p.positionZ.value = z;
      }
    } catch {
      // ignore older browsers with deprecated methods
      try {
        (p as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(x, y, z);
      } catch {
        /* no-op */
      }
    }
  }

  private updateListener(x: number, z: number, heading: number): void {
    const l = this.ctx!.listener;
    this.setPos(l, x, 1.65, z);
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    try {
      l.forwardX.value = fx;
      l.forwardY.value = 0;
      l.forwardZ.value = fz;
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    } catch {
      try {
        l.setOrientation(fx, 0, fz, 0, 1, 0);
      } catch {
        /* no-op */
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* Main update                                                       */
  /* ---------------------------------------------------------------- */

  update(dt: number, vehicle: VehicleAudioState, amb: AmbientAudioState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.updateListener(amb.x, amb.z, amb.heading);
    this.urgency = amb.urgency;
    this.nightTime = amb.night;

    // scooter
    const vol = vehicle.engineOn ? 1 : 0;
    const sp = Math.max(0, Math.min(1, vehicle.speedNorm));
    this.engOsc.frequency.setTargetAtTime(58 + sp * 116 + vehicle.throttle * 10, now, 0.06);
    this.engOsc2.frequency.setTargetAtTime(117 + sp * 232 + vehicle.throttle * 20, now, 0.06);
    this.engFilter.frequency.setTargetAtTime(430 + sp * 1000 + vehicle.throttle * 260, now, 0.08);
    this.engEnv.gain.setTargetAtTime(vol * (0.055 + vehicle.throttle * 0.045 + sp * 0.03), now, 0.07);
    this.engLfo.frequency.setTargetAtTime(10 + sp * 26, now, 0.1);
    this.tireGain.gain.setTargetAtTime(vol * Math.max(0, sp - 0.05) * 0.1 * (0.65 + vehicle.roughness * 0.7), now, 0.08);
    this.tireFilter.frequency.setTargetAtTime(780 + sp * 700 - vehicle.roughness * 240, now, 0.08);
    this.skidGain.gain.setTargetAtTime(vol * Math.min(0.2, vehicle.skid * 0.2), now, 0.04);

    // ambient beds
    // Smooth gusts above the engine, with a separate tyre wash that fades at rest.
    const rain = amb.night ? .024 + .004 * Math.sin(now * .83) + .003 * Math.sin(now * 1.41) : 0;
    this.rainBed.gain.setTargetAtTime(rain, now, .46);
    this.spray.gain.setTargetAtTime(amb.night ? vol * sp * (.043 + .024 * vehicle.skid) : 0, now, .11);
    this.trafficGain.gain.setTargetAtTime(0.007 + amb.commerce * 0.018 + sp * 0.004, now, 0.4);
    this.windGain.gain.setTargetAtTime(amb.night ? 0.012 : 0.02 + (1 - amb.commerce) * 0.008, now, 0.5);
    this.birdsBed.gain.setTargetAtTime((amb.night ? 0.001 : 0.003 + (1 - amb.commerce) * 0.008), now, 0.8);
    this.chaiGain.gain.setTargetAtTime(amb.night ? 0.08 : 0.16, now, 0.6);

    // nearest auto-rickshaw
    let near: { x: number; z: number; speed: number } | null = null;
    let nd = Infinity;
    for (const a of amb.autos) {
      const d = (a.x - amb.x) ** 2 + (a.z - amb.z) ** 2;
      if (d < nd) {
        nd = d;
        near = a;
      }
    }
    if (near) {
      this.setPos(this.autoPanner, near.x, 0.9, near.z);
      const speedN = Math.min(1, Math.abs(near.speed) / 9);
      this.autoGain.gain.setTargetAtTime(0.028 + speedN * 0.035, now, 0.12);
      this.autoOsc.frequency.setTargetAtTime(38 + speedN * 38, now, 0.12);
      this.autoOsc2.frequency.setTargetAtTime(76 + speedN * 76, now, 0.12);
      this.autoFilter.frequency.setTargetAtTime(280 + speedN * 500, now, 0.12);
      this.autoLfo.frequency.setTargetAtTime(12 + speedN * 18, now, 0.12);
    } else {
      this.autoGain.gain.setTargetAtTime(0, now, 0.2);
    }

    // occasional one-shots by timer
    this.templeBell -= dt;
    if (this.templeBell <= 0) {
      this.templeBell = 9 + Math.random() * 6;
      this.bell(now, 0, 0.13, this.panners.temple, 660, 2.8);
    }
    this.templeBell2 -= dt;
    if (this.templeBell2 <= 0) {
      this.templeBell2 = 7 + Math.random() * 4;
      this.bell(now, 0, 0.035, this.panners.temple, 520, 2.2);
    }
    this.tSchoolBell -= dt;
    if (this.tSchoolBell <= 0) {
      this.tSchoolBell = 16 + Math.random() * 8;
      this.schoolBell(now);
      this.tKids = 1.2;
    }
    this.tHammer -= dt;
    if (this.tHammer <= 0) {
      this.tHammer = 0.9 + Math.random() * 1.3;
      this.hammer(now);
    }
    this.tChaiClink -= dt;
    if (this.tChaiClink <= 0) {
      this.tChaiClink = 1.8 + Math.random() * 3.2;
      this.glassClink(now);
    }
    this.tBakeryBell -= dt;
    if (this.tBakeryBell <= 0) {
      this.tBakeryBell = 6 + Math.random() * 5;
      this.entranceBell(now);
    }
    this.tDog -= dt;
    if (this.tDog <= 0) {
      this.tDog = amb.night ? 14 + Math.random() * 12 : 9 + Math.random() * 11;
      this.dogBark(now, (Math.random() - 0.5) * 0.7);
    }
    this.tBird -= dt;
    if (this.tBird <= 0) {
      this.tBird = (amb.night ? 5 : 1.8) + Math.random() * 3.5;
      this.birdChirp(now, (Math.random() - 0.5) * 1.2, amb.commerce);
    }
    this.tFarHorn -= dt;
    if (this.tFarHorn <= 0) {
      this.tFarHorn = 9 + Math.random() * 13;
      this.farHorn(now);
    }
    this.tPassingScooter -= dt;
    if (this.tPassingScooter <= 0) {
      this.tPassingScooter = 12 + Math.random() * 16;
      this.passingScooter(now);
    }
    this.tKids -= dt;
    if (this.tKids <= 0 && !amb.night) {
      this.tKids = 18 + Math.random() * 16;
      this.kids(now);
    }
    this.tUtensils -= dt;
    if (this.tUtensils <= 0) {
      this.tUtensils = 10 + Math.random() * 12;
      this.utensils(now);
    }

    // wedding loop scheduler
    if (this.tWeddingNext - now < 0.18) {
      this.scheduleWeddingStep(this.weddingStep, this.tWeddingNext);
      this.weddingStep = (this.weddingStep + 1) % 32;
      this.tWeddingNext += 0.225;
      if (this.tWeddingNext < now) this.tWeddingNext = now + 0.1;
    }

    // music scheduler kick (also runs via interval; harmless double-check)
    if (this.nextStep - now < 0.18) this.scheduleMusic();
  }

  /* ---------------------------------------------------------------- */
  /* Music                                                             */
  /* ---------------------------------------------------------------- */

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || document.hidden || this.paused || this.muted || this.volumes.music === 0 || this.volumes.master === 0) return;
    const now = ctx.currentTime;
    if (this.nextStep < now - 0.4) this.nextStep = now + 0.06;
    while (this.nextStep - now < 0.18) {
      const beat = scoreBeat(this.step, this.urgency, this.nightTime);
      this.musicStep(beat, this.nextStep);
      this.step = (this.step + 1) % SCORE_LENGTH;
      this.nextStep += beat.seconds;
    }
  }

  private musicStep(beat: ReturnType<typeof scoreBeat>, t: number): void {
    if (beat.bass !== null) {
      const f = MIDI(beat.bass - 12);
      this.sustain(t, f, 2.8, 0.043, 'sine', 350);
      this.sustain(t + 0.035, f * 1.5, 2.2, 0.011, 'triangle', 630);
    }
    if (beat.lead >= 0) {
      const f = MIDI(beat.lead + (this.nightTime ? 0 : 12));
      this.pluck(t, f, beat.ring, this.nightTime ? 0.048 : 0.055, 'triangle');
      this.pluck(t + 0.012, f * 2.003, beat.ring * 0.34, 0.012, 'sine');
      if (beat.answer) this.pluck(t + 0.13, f / 2, 0.48, 0.018, 'sine');
    }
    if (beat.drum) this.tabla(t, beat.drum * (this.nightTime ? 0.55 : 1), beat.bass !== null ? 94 : 122);
    if (beat.shaker) this.noiseTick(t, 4400, 0.65, 0.011, 0.048);
  }

  private sustain(t: number, f: number, dur: number, gain: number, type: OscillatorType, cutoff: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.25);
    g.gain.setValueAtTime(gain, t + dur - 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pluck(t: number, f: number, decay: number, gain: number, type: OscillatorType): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(lp).connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  private tabla(t: number, gain: number, f: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + 0.26);
  }

  private noiseTick(t: number, freq: number, q: number, gain: number, dur: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /* ---------------------------------------------------------------- */
  /* Sound effects                                                     */
  /* ---------------------------------------------------------------- */

  private tone(t: number, f: number, dur: number, gain: number, type: OscillatorType, dest: AudioNode = this.worldGain, attack = 0.01, freqEnd?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  private burst(t: number, dur: number, gain: number, freq: number, q: number, type: BiquadFilterType = 'bandpass', dest: AudioNode = this.worldGain): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  horn(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - this.lastHorn < 0.75) return;
    this.lastHorn = t;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.060, t + 0.018);
    g.gain.setValueAtTime(0.055, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1300;
    for (const f of [392, 494]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.5;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + 0.5);
    }
    lp.connect(g).connect(this.worldGain);
  }

  bump(strength = 0.5): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const s = Math.max(0.1, Math.min(1, strength));
    this.tone(t, 78, 0.22, 0.14 * s, 'sine', this.worldGain, 0.006, 42);
    this.burst(t, 0.15, 0.05 * s, 280, 0.6, 'lowpass');
    this.burst(t, 0.22, 0.02 * s, 3000, 0.9, 'highpass');
  }

  collision(strength = 0.6): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const s = Math.max(0.15, Math.min(1, strength));
    this.tone(t, 64, 0.32, 0.19 * s, 'sine', this.worldGain, 0.004, 38);
    this.burst(t, 0.2, 0.075 * s, 240, 0.5, 'lowpass');
    this.burst(t, 0.16, 0.025 * s, 1900, 1.1, 'bandpass');
  }

  pickup(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.burst(t, 0.18, 0.05, 1400, 0.8, 'bandpass');
    this.tone(t + 0.04, 520, 0.16, 0.07, 'triangle');
    this.tone(t + 0.12, 780, 0.2, 0.07, 'triangle');
    this.tone(t + 0.12, 1560, 0.2, 0.02, 'sine');
  }

  menuClick(): void {
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    this.tone(t,392,.08,.044,"triangle");
    this.tone(t+.055,587,.13,.028,"sine");
  }

  speechBubble(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.tone(t, 640, 0.07, 0.035, 'triangle');
    this.tone(t + 0.065, 880, 0.09, 0.03, 'sine');
  }

  messagePop(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.clearForCue(0.9);
    this.tone(t, 525, 0.1, 0.042, 'sine', this.worldGain, 0.006, 617);
    this.burst(t, 0.038, 0.018, 1550, 1.1);
  }

  phoneRing(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.clearForCue(0.85);
    this.tone(t, 392, 0.18, 0.065, 'triangle');
    this.tone(t + 0.16, 523.25, 0.27, 0.061, 'triangle');
    this.tone(t + 0.17, 1046.5, 0.16, 0.013, 'sine');
  }

  callConnect(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.tone(t, 520, 0.12, 0.05, 'triangle');
    this.tone(t + 0.13, 700, 0.18, 0.055, 'triangle');
  }

  landmark(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - this.lastLandmark < 0.6) return;
    this.lastLandmark = t;
    this.clearForCue(0.5);
    this.tone(t, 493.88, 0.16, 0.036, 'sine');
    this.tone(t + 0.095, 659.25, 0.33, 0.033, 'triangle');
  }

  timeWarning(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.tone(t, 180, 0.16, 0.055, 'sine', this.worldGain, 0.008, 136);
    this.tone(t + 0.19, 180, 0.13, 0.039, 'sine', this.worldGain, 0.008, 141);
  }

  private bell(t: number, f: number, gain: number, dest: AudioNode, baseFreq: number, dur: number): void {
    void f;
    const partials = [1, 2.01, 2.72, 4.15];
    partials.forEach((m, i) => this.tone(t + i * 0.006, baseFreq * m, dur * (1 - i * 0.15), gain / (i + 1), 'sine', dest, 0.012));
    this.burst(t, 0.06, 0.02, 2600, 0.8, 'bandpass', dest);
  }

  private schoolBell(t: number): void {
    const dest = this.panners.school;
    for (let rep = 0; rep < 3; rep++) {
      const tt = t + rep * 0.26;
      this.tone(tt, 1040, 0.23, 0.075, 'square', dest, 0.006);
      this.tone(tt, 1560, 0.23, 0.03, 'sine', dest, 0.006);
    }
  }

  private hammer(t: number): void {
    const dest = this.panners.construction;
    for (let i = 0; i < 3; i++) {
      const tt = t + i * (0.26 + Math.random() * 0.1);
      this.burst(tt, 0.055, 0.16, 1250, 1.3, 'bandpass', dest);
      this.tone(tt, 170, 0.06, 0.09, 'sine', dest, 0.003, 110);
    }
  }

  private glassClink(t: number): void {
    const dest = this.panners.chai;
    const f = 1500 + Math.random() * 1300;
    this.tone(t, f, 0.18, 0.035, 'sine', dest, 0.003);
    this.tone(t + 0.05, f * 1.41, 0.16, 0.025, 'sine', dest, 0.003);
    this.noiseTickAt(t, freqOfDest(this.ctx!, dest), 0.3, 0.01, 0.05, dest);
  }

  private entranceBell(t: number): void {
    const dest = this.panners.bakery;
    this.tone(t, 1318, 0.35, 0.045, 'sine', dest, 0.004);
    this.tone(t + 0.12, 1760, 0.45, 0.03, 'sine', dest, 0.004);
  }

  private dogBark(t: number, pan: number): void {
    const ctx = this.ctx!;
    void pan;
    const p = ctx.createStereoPanner();
    p.pan.value = pan * 0.6;
    p.connect(this.sceneGain);
    for (let i = 0; i < 2 + Math.round(Math.random()); i++) {
      const tt = t + i * 0.21;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(260 + Math.random() * 40, tt);
      o.frequency.exponentialRampToValueAtTime(120, tt + 0.11);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 520;
      f.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.024, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.14);
      o.connect(f).connect(g).connect(p);
      o.start(tt);
      o.stop(tt + 0.18);
    }
  }

  private birdChirp(t: number, pan: number, commerce: number): void {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.sceneGain);
    const n = commerce > 0.6 ? 1 : 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.13;
      const f = (2600 + Math.random() * 1600) * (this.nightTime ? 0.8 : 1);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(f * 1.25, tt + 0.05);
      o.frequency.exponentialRampToValueAtTime(f * 0.95, tt + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime((this.nightTime ? 0.014 : 0.03) * (commerce > 0.6 ? 0.55 : 1), tt + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.18);
      o.connect(g).connect(p);
      o.start(tt);
      o.stop(tt + 0.2);
    }
  }

  private farHorn(t: number): void {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    p.pan.value = (Math.random() - 0.5) * 1.1;
    p.connect(this.sceneGain);
    const f = 420 + Math.random() * 150;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.016, t + 0.03);
    g.gain.setValueAtTime(0.016, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 750;
    for (const ff of [f, f * 1.26]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = ff;
      o.connect(lp);
      o.start(t);
      o.stop(t + 0.38);
    }
    lp.connect(g).connect(p);
  }

  private passingScooter(t: number): void {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    const dir = Math.random() > 0.5 ? 1 : -1;
    p.pan.setValueAtTime(-0.8 * dir, t);
    p.pan.linearRampToValueAtTime(0.8 * dir, t + 2.2);
    p.connect(this.sceneGain);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(66, t);
    o.frequency.linearRampToValueAtTime(148, t + 2.0);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.028, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(f).connect(g).connect(p);
    o.start(t);
    o.stop(t + 2.3);
  }

  private kids(t: number): void {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.random() * 0.8 - 0.4;
    p.connect(this.sceneGain);
    for (let i = 0; i < 4; i++) {
      const tt = t + i * 0.2;
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = 420 + Math.random() * 300;
      o.frequency.setValueAtTime(f * 0.8, tt);
      o.frequency.exponentialRampToValueAtTime(f * 1.4, tt + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.013, tt + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.2);
      o.connect(g).connect(p);
      o.start(tt);
      o.stop(tt + 0.22);
    }
  }

  private utensils(t: number): void {
    const p = this.ctx!.createStereoPanner();
    p.pan.value = Math.random() - 0.5;
    p.connect(this.sceneGain);
    for (let i = 0; i < 3; i++) this.tone(t + i * 0.09 + Math.random() * 0.05, 1800 + Math.random() * 900, 0.22, 0.012, 'sine', p, 0.003);
  }

  private noiseTickAt(t: number, _freq: number, q: number, gain: number, dur: number, dest: AudioNode): void {
    void _freq;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 4000;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private scheduleWeddingStep(step: number, t: number): void {
    // Original 32-step festive pattern: dholak + a bright shehnai-ish reed line.
    // Quantised slightly behind the beat, as if drifting from a shamiana far away.
    const now = this.ctx!.currentTime;
    if (t < now - 0.5) return;
    const pat = [0, 4, 5, 4, 3, 4, 2, 1, 0, 4, 5, 7, 5, 4, 3, -1, 0, 4, 5, 4, 3, 4, 2, 1, 2, 3, 4, 5, 4, 2, 1, -1];
    const scale = [0, 2, 3, 5, 7, 9, 10, 12];
    const note = pat[step];
    if (note >= 0) {
      const f = 330 * Math.pow(2, scale[note % scale.length] / 12);
      const ctx = this.ctx!;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.99, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.08);
      const vib = ctx.createOscillator();
      vib.frequency.value = 5.2;
      const vg = ctx.createGain();
      vg.gain.value = f * 0.006;
      vib.connect(vg).connect(o.frequency);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1550;
      lp.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.055, t + 0.035);
      g.gain.setValueAtTime(0.05, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(lp).connect(g).connect(this.weddingGain);
      o.start(t);
      o.stop(t + 0.3);
      vib.start(t);
      vib.stop(t + 0.3);
    }
    // dholak with a slightly different accent pattern
    const dhol = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0];
    if (dhol[step % 16]) {
      const ctx = this.ctx!;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(step % 4 === 0 ? 96 : 148, t);
      o.frequency.exponentialRampToValueAtTime(56, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.1, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(this.weddingGain);
      o.start(t);
      o.stop(t + 0.24);
    }
    if (step % 4 === 2) this.noiseTickAt(t, 0, 0.25, 0.014, 0.05, this.weddingGain);
    void now;
  }

  // ---------------------------------------------------------------- //

  successJingle(stars: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - this.lastSuccess < 1.3) return;
    this.lastSuccess = t;
    this.clearForCue(1.15);
    // A real handoff in sound: bag latch, receipt sliding out, rubber stamp,
    // then the phone's rising fourth resolves home. No sampled audio.
    this.tone(t, 235, 0.048, 0.08, 'triangle', this.worldGain, 0.003, 111);
    this.burst(t + 0.055, 0.14, 0.067, 1750, 0.55);
    this.burst(t + 0.19, 0.068, 0.07, 425, 0.6, 'lowpass');
    this.tone(t + 0.19, 106, 0.19, 0.11, 'sine', this.worldGain, 0.004, 61);
    for (const [offset, semis, length] of [[0.23, 7, 0.23], [0.42, 12, 0.25], [0.68, 16, 0.44]] as const) {
      this.tone(t + offset, MIDI(semis), length, 0.059, 'triangle');
      this.tone(t + offset + 0.009, MIDI(semis + 12), length * 0.53, 0.014, 'sine');
    }
    if (stars >= 3) this.tone(t + 0.72, MIDI(7), 0.5, 0.028, 'sine');
  }

  correctLocation(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.tone(t, MIDI(16), 0.35, 0.055, 'triangle');
    this.tone(t + 0.11, MIDI(19), 0.4, 0.055, 'triangle');
    this.tone(t + 0.22, MIDI(24), 0.6, 0.05, 'triangle');
  }

  newArea(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    [0, 4, 7, 12, 16].forEach((s, i) => this.tone(t + i * 0.1, MIDI(s + 12), 0.5, 0.045, 'triangle'));
  }

  timeUp(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.tone(t, 176, 0.59, 0.063, 'triangle', this.worldGain, 0.025, 131);
    this.tone(t + 0.25, 132, 0.9, 0.07, 'triangle');
    this.tabla(t + 0.55, 0.1, 80);
  }
}

function freqOfDest(_ctx: AudioContext, _dest: AudioNode): number {
  return 4000;
}
