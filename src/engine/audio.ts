import type { SoundId } from "./types";
import { machines, type MachineId } from "./machines";

const paths: Record<SoundId, string> = {
  door: "/audio/door.mp3", beep: "/audio/beep.mp3", clack: "/audio/contact-1.wav", clank: "/audio/clank.mp3",
  click: "/audio/click.mp3", steam: "/audio/steam.mp3", ticker: "/audio/ticker.mp3",
};
type Atmosphere = "old" | "modern" | "harmony" | "silent";
const cycleSeconds = 6.4;
const contactFiles = [paths.clack, "/audio/contact-2.wav", "/audio/contact-3.wav"];

/** Original procedural score: the music belongs to the machinery. */
export class StageAudio {
  #muted = false;
  #active = new Map<SoundId, HTMLAudioElement>();
  #contact = 0;
  #measure = 0;
  #context?: AudioContext;
  #master?: GainNode;
  #noise?: AudioBuffer;
  #timer?: number;
  #mode: Atmosphere = "old";
  #fault = false;
  #focus?: MachineId;
  #listeningUntil = 0;
  #solo = new Set<GainNode>();
  #recordSolo = false;
  #ambientParts = new Set<GainNode>();
  #sacrificed = false;
  #envelopes = new Set<GainNode>();

  get silent(): boolean { return this.#mode === "silent"; }
  get muted(): boolean { return this.#muted; }

  startAmbience(): void {
    if (typeof AudioContext === "undefined") return;
    if (!this.#context) {
      this.#context = new AudioContext();
      this.#master = this.#context.createGain();
      this.#master.gain.value = this.#muted ? 0 : .65;
      this.#master.connect(this.#context.destination);
      this.#noise = this.#context.createBuffer(1, this.#context.sampleRate * 2, this.#context.sampleRate);
      const data = this.#noise.getChannelData(0);
      let seed = 73;
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647;
        data[i] = (seed / 2147483647 * 2 - 1) * .45;
      }
    }
    void this.#context.resume().then(() => {
      if (!this.#timer && !this.silent) this.beginCycle();
    }).catch(() => undefined);
  }

  private beginCycle(): void {
    this.cycle();
    this.#timer = window.setInterval(() => this.cycle(), cycleSeconds * 1000);
  }

  setAtmosphere(mode: Atmosphere, fault = false): void {
    if (this.#context) for (const gain of this.#envelopes) {
      gain.gain.cancelScheduledValues(this.#context.currentTime);
      gain.gain.setTargetAtTime(0, this.#context.currentTime, .06);
    }
    for (const [id, source] of this.#active) {
      // The final isolator may still be settling when the mains go off.
      if (mode === "silent" && id === "clack") continue;
      source.pause();
      this.#active.delete(id);
    }
    this.#mode = mode; this.#fault = fault; this.#focus = undefined;
    this.#measure = 0;
    this.#listeningUntil = 0;
    this.#sacrificed = mode === "harmony";
    window.clearInterval(this.#timer);
    this.#timer = undefined;
    if (this.#context?.state === "running" && !this.silent) this.beginCycle();
  }
  focus(id?: MachineId): void {
    if (id) this.hushParts();
    this.#focus = id;
  }
  repair(): void { this.#fault = false; }
  sacrifice(): void {
    this.#sacrificed = true;
    this.hushParts();
  }

  private hushParts(): void {
    if (!this.#context) return;
    const now = this.#context.currentTime;
    for (const gain of [...this.#solo,...this.#ambientParts]) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, .012);
    }
    this.#solo.clear();
    this.#ambientParts.clear();
  }

  almost(): void {
    this.setAtmosphere("old");
    this.chord(false);
  }

  // The three pitches come from the transformer, fan and tape index.
  private chord(resolved: boolean): void {
    if (!this.#context) return;
    const t = this.#context.currentTime + .04;
    // Eight pulses per revolution. The empty fourth pulse leaves room for the
    // missing transport. On alternate turns only the lower resonances answer.
    for (const [beat, pitch, pan] of [[0,220,0],[1,330,.45],[2,440,-.35],[4,660,.45],[5,880,0],[6,440,0]]) {
      if (!resolved && beat === 6) break;
      const start = t + beat * (cycleSeconds / 8);
      const echo = resolved && this.#measure % 2 === 1;
      if (echo && (beat === 1 || beat === 5)) continue;
      const note = echo ? pitch / 2 : pitch;
      const strength = echo ? .031 : .045;
      this.tone(start, 1.58, note, note, strength, pan, "sine");
      this.tone(start, .42, note * 2.012, note * 2, .008, pan, "triangle");
      if (beat === 6) {
        this.tone(start, 1.56, 220, 220, .028, 0, "sine");
        this.tone(start, 1.56, 330, 330, .023, .45, "sine");
      }
    }
  }

  private cycle(): void {
    const ctx = this.#context;
    if (!ctx || ctx.state !== "running" || this.#mode === "silent") return;
    const t = ctx.currentTime + .04;
    if (this.#mode === "modern") {
      this.tone(t, 7.4, 164.8, 164.8, .007, 0, "sine");
      this.air(t, 7.4, 1600, .027, 0);
      return;
    }
    const harmony = this.#mode === "harmony";
    if (harmony) this.chord(true);
    this.#measure++;
    if (t > this.#listeningUntil && !this.#focus) {
      if (!this.#sacrificed) this.phrase("jerry", t, .38);
      this.phrase("mike", t + (harmony ? 0 : .24), .36);
      this.phrase("linda", t + (harmony ? 0 : .53), .34);
    }
    this.air(t, 7.4, 440, .042, .55);
    this.tone(t, 7.4, 55, 55, harmony ? .022 : .013, -.2, "sine");
    this.tone(t, 7.4, 82.5, 82.5, harmony ? .018 : .008, .2, "sine");
    // A slow beating against the transformer disappears with Jerry's motor.
    this.tone(t, 7.4, 110, 110, .012, 0, "sine");
    if (!this.#sacrificed && !this.#focus) {
      this.#ambientParts.add(this.tone(t, 7.4, 110.8, 110.3, .009, -.55, "triangle"));
    }
  }

  // The shaky auction clip is Mike’s contact chattering in isolation.
  relayClip(): void {
    const ctx = this.#context;
    if (!ctx || this.silent) return;
    this.hushParts();
    this.#listeningUntil = ctx.currentTime + 1.4;
    this.#recordSolo = true;
    for (const offset of [0, .116, .63, .75, .87]) {
      this.phrase("mike", ctx.currentTime + .03 + offset, .76, 2);
    }
    this.#recordSolo = false;
  }

  voice(id: MachineId, part?: number): void {
    const ctx = this.#context;
    if (!ctx || this.#mode === "silent" || (id === "jerry" && this.#sacrificed)) return;
    this.hushParts();
    this.#active.get("steam")?.pause();
    this.#listeningUntil = ctx.currentTime + 1.6;
    this.#recordSolo = true;
    this.phrase(id, ctx.currentTime + .03, .95, part);
    this.#recordSolo = false;
  }

  private phrase(id: MachineId, t: number, a: number, part?: number): void {
    const {x:p, starts} = machines[id];
    const at = (i:number) => t + (part === undefined ? starts[i] : 0);
    const hear = (i:number) => part === undefined || part === i;
    // Moving resonances of a motor buzz approximate the mouth shapes in the log.
    const reed = (i:number, d:number, hz:number, bands:number[][]) => {
      const ctx = this.#context!;
      const motor = ctx.createOscillator();
      motor.type = "sawtooth";
      motor.frequency.value = hz;
      const out = this.envelope(at(i), d, .15*a, p);
      for (const [from,to] of bands) {
        const band = ctx.createBiquadFilter();
        band.type = "bandpass"; band.Q.value = 5;
        band.frequency.setValueAtTime(from, at(i));
        band.frequency.exponentialRampToValueAtTime(to, at(i)+d*.85);
        motor.connect(band); band.connect(out);
      }
      motor.start(at(i)); motor.stop(at(i)+d);
    };
    if (id === "jerry") {
      if (hear(0)) {
        this.air(t,.035,1100,.38*a,p);
        this.air(t+.028,.18,2900,.17*a,p);
        this.tone(t,.21,166,175,.04*a,p,"triangle");
      }
      if (hear(1)) reed(1,.59,174,[[580,390],[1860,1330],[2600,1580]]);
      if (hear(2)) {
        reed(2,.38,220,[[300,275],[2300,2450]]);
        this.tone(at(2),.32,880,880,.027*a,p,"sine");
      }
    } else if (id === "mike") {
      if (hear(0)) this.tone(t,.46,110,110,.082*a,p,"triangle");
      if (hear(1)) reed(1,.56,110,[[785,335],[1170,2240]]);
      if (hear(2) && !this.#fault) this.air(at(2),.085,1610,.45*a,p);
    } else {
      if (hear(0)) reed(0,.42,165,[[330,410],[1100,2050],[2850,2700]]);
      if (hear(1)) this.tone(at(1),.46,165,165,.067*a,p,"triangle");
      if (hear(2)) {
        this.tone(at(2),.06,330,140,.069*a,p,"triangle");
        this.air(at(2),.04,3400,.14*a,p);
        this.air(at(2)+.045,.34,520,.15*a,p);
        this.air(at(2)+.045,.34,1500,.065*a,p);
      }
    }
  }

  private envelope(t: number, duration: number, volume: number, pan: number): GainNode {
    const ctx = this.#context!;
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner(); panner.pan.value = pan;
    // A future attack can be cancelled before it starts. Never let that
    // expose Web Audio's default unity gain underneath the automation.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    // Crossfade sustained room tones over one second at the cycle boundary.
    const bed = duration > cycleSeconds;
    gain.gain.linearRampToValueAtTime(volume, t + (bed ? duration - cycleSeconds : Math.min(.08, duration * .2)));
    gain.gain.setValueAtTime(volume, t + (bed ? cycleSeconds : duration * .65));
    gain.gain.linearRampToValueAtTime(0, t + duration);
    gain.connect(panner); panner.connect(this.#master!);
    this.#envelopes.add(gain);
    if (this.#recordSolo) this.#solo.add(gain);
    else if (duration < 1) this.#ambientParts.add(gain);
    window.setTimeout(() => { gain.disconnect(); panner.disconnect(); this.#envelopes.delete(gain); this.#solo.delete(gain); this.#ambientParts.delete(gain); }, (t - ctx.currentTime + duration + .2) * 1000);
    return gain;
  }

  private tone(t: number, d: number, from: number, to: number, volume: number, pan: number, type: OscillatorType): GainNode {
    const ctx = this.#context!;
    const osc = ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + d);
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 1100;
    const out = this.envelope(t, d, volume, pan);
    osc.connect(filter); filter.connect(out);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); };
    osc.start(t); osc.stop(t + d);
    return out;
  }

  private air(t: number, d: number, frequency: number, volume: number, pan: number): void {
    const ctx = this.#context!;
    const source = ctx.createBufferSource(); source.buffer = this.#noise!; source.loop = d > 2;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = .8;
    source.connect(filter); filter.connect(this.envelope(t, d, volume, pan));
    source.onended = () => { source.disconnect(); filter.disconnect(); };
    source.start(t); source.stop(t + d);
  }

  play(id: SoundId, volume = .28): void {
    if (this.#muted || (this.silent && id !== "door")) return;
    this.#active.get(id)?.pause();
    const path = id === "clack" ? contactFiles[this.#contact++ % contactFiles.length] : paths[id];
    const audio = new Audio(path);
    const trim = {click: .39, clack: 1.1, clank: .51, steam: .84, ticker: .3, beep: .25, door: 1.18};
    audio.volume = Math.min(1, volume * trim[id]);
    this.#active.set(id, audio);
    const release = () => {
      if (this.#active.get(id) === audio) this.#active.delete(id);
    };
    audio.addEventListener("ended", release, { once: true });
    void audio.play().catch(release);
  }

  toggleMute(): boolean {
    this.#muted = !this.#muted;
    if (this.#master && this.#context) this.#master.gain.setTargetAtTime(this.#muted ? 0 : .65, this.#context.currentTime, .08);
    for (const audio of this.#active.values()) audio.muted = this.#muted;
    return this.#muted;
  }
}
