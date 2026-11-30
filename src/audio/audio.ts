/** Sons synthétisés (Web Audio) : aucune ressource à télécharger. */
export type Sfx = 'click' | 'build' | 'road' | 'zone' | 'bulldoze' | 'error' | 'coin' | 'chapter' | 'fire' | 'victory';

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer = 0;
  private step = 0;
  music = 0.5;
  sfx = 0.7;

  /** À appeler sur un geste de l'utilisateur (politique des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.setVolumes(this.music, this.sfx);
    this.startMusic();
  }

  /** Appli en arrière-plan : le son se coupe, et revient au retour. */
  veille(active: boolean): void {
    if (!this.ctx) return;
    if (active) void this.ctx.suspend();
    else if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(music: number, sfx: number): void {
    this.music = music;
    this.sfx = sfx;
    if (this.musicGain) this.musicGain.gain.value = music * 0.16;
    if (this.sfxGain) this.sfxGain.gain.value = sfx * 0.5;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, out: GainNode | null = this.sfxGain, slide = 0): void {
    if (!this.ctx || !out) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq = 800): void {
    if (!this.ctx || !this.sfxGain) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  play(s: Sfx): void {
    if (!this.ctx || this.sfx <= 0) return;
    switch (s) {
      case 'click':
        this.tone(880, 0.06, 'triangle', 0.2);
        break;
      case 'build':
        this.noise(0.18, 0.5, 500);
        this.tone(196, 0.2, 'triangle', 0.35, 0.02);
        this.tone(294, 0.25, 'triangle', 0.25, 0.1);
        break;
      case 'road':
        this.noise(0.12, 0.35, 1200);
        break;
      case 'zone':
        this.tone(523, 0.08, 'sine', 0.2);
        this.tone(659, 0.1, 'sine', 0.2, 0.06);
        break;
      case 'bulldoze':
        this.noise(0.35, 0.6, 300);
        break;
      case 'error':
        this.tone(220, 0.15, 'square', 0.12, 0, this.sfxGain, 0.7);
        break;
      case 'coin':
        this.tone(988, 0.08, 'triangle', 0.25);
        this.tone(1319, 0.16, 'triangle', 0.25, 0.07);
        break;
      case 'fire':
        this.noise(0.6, 0.4, 900);
        this.tone(440, 0.3, 'sawtooth', 0.08, 0, this.sfxGain, 1.5);
        break;
      case 'chapter':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.28, i * 0.12));
        break;
      case 'victory':
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.28, i * 0.14));
        break;
    }
  }

  /** Musique d'ambiance générative : nappe douce et arpège en mode lydien. */
  private startMusic(): void {
    const scale = [261.6, 293.7, 329.6, 370, 392, 440, 493.9, 523.3];
    const chords = [[0, 2, 4], [1, 3, 5], [4, 6, 1], [5, 7, 2]];
    const tick = (): void => {
      if (!this.ctx || !this.musicGain) return;
      if (this.music > 0 && this.ctx.state === 'running') {
        const ch = chords[Math.floor(this.step / 8) % chords.length]!;
        if (this.step % 8 === 0) for (const k of ch) this.tone(scale[k]! / 2, 3.6, 'sine', 0.18, 0, this.musicGain);
        if (Math.random() < 0.55) {
          const k = ch[Math.floor(Math.random() * 3)]! + (Math.random() < 0.3 ? 7 : 0);
          this.tone(scale[k % 8]! * (k >= 7 ? 2 : 1), 0.9, 'triangle', 0.1, 0, this.musicGain);
        }
      }
      this.step++;
      this.musicTimer = window.setTimeout(tick, 450);
    };
    window.clearTimeout(this.musicTimer);
    tick();
  }
}
