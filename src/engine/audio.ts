import type { SampleId, SoundId } from "./types";
import { cycleSeconds, machines, phraseLength, pickup, pulse, type MachineId, type Strike } from "./machines";

const paths: Record<SampleId, string> = {
  door: "/audio/door.mp3", beep: "/audio/beep.mp3", clack: "/audio/contact-1.wav", clank: "/audio/clank.mp3",
  click: "/audio/click.mp3", steam: "/audio/steam.mp3", ticker: "/audio/ticker.mp3",
};
type Atmosphere = "old" | "modern" | "harmony" | "silent";
const contactFiles = [paths.clack, "/audio/contact-2.wav", "/audio/contact-3.wav"];

/** Original procedural score: the music belongs to the machinery. */
export class StageAudio {
  #muted = false;
  #active = new Map<SampleId, HTMLAudioElement>();
  #contact = 0;
  #measure = 0;
  #context?: AudioContext;
  #master?: GainNode;
  #noise?: AudioBuffer;
  #offset = 0;
  #nextTurn = 0;
  #timer?: number;
  #mode: Atmosphere = "old";
  #fault = false;
  #focus?: MachineId;
  #listeningUntil = 0;
  #solo = new Set<GainNode>();
  #recordSolo = false;
  #ambientParts = new Set<GainNode>();
  #sacrificed = false;
  #transferred = false;
  #envelopes = new Set<GainNode>();

  constructor(private readonly lights?: { strike: (event: Strike) => void; clear: () => void }) {}

  get silent(): boolean { return this.#mode === "silent"; }
  get muted(): boolean { return this.#muted; }
  get canListen(): boolean { return !this.#muted && this.#context?.state === "running" && !this.silent; }

  startAmbience(): void {
    if (typeof AudioContext === "undefined") return;
    if (!this.#context) {
      try { this.#context = new AudioContext(); }
      catch { return; }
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
    this.#nextTurn = this.#context!.currentTime + pickup;
    this.cycle();
    // Schedule a little ahead of the boundary, against the *audio* clock.
    // If the tab slept through a measure, never dump the backlog on resume.
    this.#timer = window.setInterval(() => {
      const ctx = this.#context!;
      if (ctx.state !== "running" || ctx.currentTime < this.#nextTurn - .18) return;
      if (this.#nextTurn < ctx.currentTime) this.#nextTurn = ctx.currentTime + pickup;
      this.cycle();
    }, 100);
  }

  setAtmosphere(mode: Atmosphere, fault = false): void {
    this.lights?.clear();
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
    this.#transferred = this.#sacrificed;
    window.clearInterval(this.#timer);
    this.#timer = undefined;
    // This is the only sound made *by* disconnecting the supply. It must
    // start outside the set of envelopes we just cancelled.
    if (mode === "silent" && this.#context) this.isolator(this.#context.currentTime);
    if (this.#context?.state === "running" && !this.silent) this.beginCycle();
  }
  focus(id?: MachineId): void {
    if (id) this.hushParts();
    this.#focus = id;
  }
  repair(): void { this.#fault = false; }
  transfer(): void { this.#transferred = this.#sacrificed; }
  sacrifice(): void {
    this.#sacrificed = true;
    this.hushParts();
  }

  private hushParts(): void {
    this.lights?.clear();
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
    if (this.#context) this.chord(false, this.#context.currentTime + pickup);
  }

  // The three pitches come from the transformer, fan and tape index.
  private chord(resolved: boolean, t: number): void {
    // Eight pulses per revolution. The empty fourth pulse leaves room for the
    // missing transport. On alternate turns only the lower resonances answer.
    const echo = resolved && this.#measure % 2 === 1;
    // Miss Vale's drawing reserves the whole name, including the index reed.
    // Let the low octave decay before the rest, not into it.
    const restAt = 4 * pulse - phraseLength("jerry");
    for (const [beat, pitch, pan] of [[0,220,0],[1,330,.45],[2,440,-.35],[4,660,.45],[5,880,0],[6,440,0]]) {
      if (!resolved && beat === 6) break;
      const start = t + beat * pulse;
      if (echo && (beat === 1 || beat === 5)) continue;
      const note = echo ? pitch / 2 : pitch;
      const strength = (echo ? .029 : .041) * (note >= 660 ? .63 : 1);
      // A struck reed speaks quickly. Its lower octave rings in the cabinet
      // after the attack, then the whole frame is still for the empty beat.
      const ring = beat < 4 ? Math.min(1.58, restAt - beat * pulse - .035) : 1.58;
      this.tone(start, ring, beat === 6 ? note : note * 1.003, note, strength, pan, "sine");
      this.tone(start, .39, note * 2.012, note * 2, .012, pan, "triangle", true);
      this.tone(start + .035, ring, note / 2, note / 2, strength * .63, pan, "triangle");
      if (beat === 6) {
        this.tone(start, 1.56, 220, 220, .028, 0, "sine");
        this.tone(start, 1.56, 330, 330, .023, .45, "sine");
        this.brass(start, .53, 0);
      }
    }
    // The returning fan answers the sweep in contrary motion. It can't
    // settle until the last stroke, which is missing during the first shift.
    if (resolved) {
      const answer = echo ? [220,165,132] : [330,264,247.5];
      answer.forEach((note, i) => {
        this.tone(t + [0,1.5,4][i]*pulse, [1.32, restAt-1.5*pulse, 1.6][i], note, note, .023, .5, "sine");
      });
    }
  }

  private cycle(): void {
    const ctx = this.#context;
    if (!ctx || ctx.state !== "running" || this.#mode === "silent") return;
    const t = this.#nextTurn;
    this.#nextTurn += cycleSeconds;
    if (this.#mode === "modern") {
      this.tone(t, 7.4, 164.8, 164.8, .007, 0, "sine");
      this.air(t, 7.4, 1600, .027, 0);
      return;
    }
    const harmony = this.#mode === "harmony";
    if (harmony) this.chord(true,t);
    const turn = this.#measure++ % 4;
    if (t > this.#listeningUntil && !this.#focus) {
      // The cabinets take turns coming to the foreground. The first turn
      // leaves the tape gate exposed. At four the pair share a downbeat.
      if (!this.#sacrificed) this.phrase("jerry", t + [.6,2.65,.2,1.35][turn], turn === 0 ? .51 : .29);
      this.phrase("mike", t + (harmony ? 0 : [2.1,.15,1.5,1.82][turn]), turn === 1 ? .46 : .35);
      this.phrase("linda", t + (harmony ? 0 : [3.36,1.64,2.16,.2][turn]), turn === 3 ? .44 : .33);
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

  voice(id: MachineId, part?: number, omitLast = false): void {
    const ctx = this.#context;
    if (this.silent || (id === "jerry" && this.#sacrificed)) return;
    this.hushParts();
    this.#active.get("steam")?.pause();
    this.#listeningUntil = (ctx?.currentTime ?? 0) + 1.6;
    this.#recordSolo = true;
    this.phrase(id, (ctx?.currentTime ?? 0) + pickup, .95, part, omitLast);
    this.#recordSolo = false;
  }

  // The same sprung tongue is heard first on the left and later in the centre.
  private brass(t: number, a: number, p: number): void {
    this.tone(t, .26, 892, 880, .044*a, p, "sine", true);
    this.tone(t, .116, 1775, 1760, .018*a, p, "sine", true);
  }

  private isolator(t: number): void {
    this.air(t,.055,2570,.2,0,true);
    this.tone(t+.021,.108,350,144,.06,0,"triangle",true);
    this.air(t+.064,.115,830,.29,0,true);
    this.tone(t+.064,.26,187,78,.11,0,"triangle",true);
  }

  private phrase(id: MachineId, t: number, a: number, part?: number, omitLast = false): void {
    const {x:p, starts, lengths} = machines[id];
    const ctx = this.#context;
    // This score also conducts the silent rest, and works without an audio device.
    for (let i = 0; i < starts.length; i++) {
      if (part !== undefined && i !== part) continue;
      const at = t + (part === undefined ? starts[i] : 0);
      const rest = i === 2 && (omitLast || (id === "mike" && this.#fault));
      this.lights?.strike({id, part:i, delay: Math.max(0, at - (ctx?.currentTime ?? 0)), duration:lengths[i], rest});
      if (!ctx || rest) continue;
      // A single motor drives parallel resonators. Moving bands, not a pitch
      // slide, carry the vowel; the drive remains a recognisable machine.
      const reed = (d: number, hz: number, bands: [number,number,number][]) => {
        const motor = ctx.createOscillator();
        motor.type = "sawtooth";
        motor.frequency.value = hz;
        const out = this.envelope(at, d, .18*a, p);
        for (const [from,to,weight] of bands) {
          const band = ctx.createBiquadFilter();
          band.type = "bandpass"; band.Q.value = 5;
          band.frequency.setValueAtTime(from, at);
          band.frequency.setValueAtTime(from, at+d*.22);
          band.frequency.exponentialRampToValueAtTime(to, at+d*.81);
          const level = ctx.createGain();
          level.gain.value = weight;
          motor.connect(band); band.connect(level); level.connect(out);
        }
        motor.start(at); motor.stop(at+d);
      };

      if (id === "jerry") {
        if (i === 0) {
          // [d͡ʒ] Gate closes against the tongue, then scrapes along the guide.
          this.tone(at,.19,157,174,.057*a,p,"triangle");
          this.air(at+.022,.038,1450,.26*a,p,true);
          this.brass(at+.022,.72*a,p);
          this.air(at+.035,.153,2520,.127*a,p);
        } else if (i === 1) {
          reed(lengths[i],174,[[565,405,.83],[1870,1320,1.6],[2580,1610,1.8]]);
        } else {
          reed(lengths[i],220,[[320,277,.72],[2280,2510,1.35],[2990,3180,.68]]);
          this.tone(at,.33,875,880,.025*a,p,"sine");
        }
      } else if (id === "mike") {
        if (i === 0) {
          this.tone(at,lengths[i],110,110,.066*a,p,"triangle");
          this.tone(at+.016,.35,220,220,.038*a,p,"sine");
        } else if (i === 1) {
          reed(lengths[i],110,[[760,326,1.05],[1170,2240,1.5],[2450,2850,1.1]]);
        } else {
          // Brief closure after the sweep. The air stops dead; metal rings on.
          this.air(at,.048,1740,.57*a,p,true);
          if (this.#transferred) this.brass(at,.9*a,p);
        }
      } else {
        if (i === 0) {
          reed(lengths[i],165,[[332,413,.71],[1290,2010,1.04],[2940,2630,.87]]);
          this.air(at+.12,.23,2110,.029*a,p);
        } else if (i === 1) {
          this.tone(at,lengths[i],165,165,.057*a,p,"triangle");
          this.tone(at,.4,330,330,.029*a,p,"sine");
          this.air(at,.41,1120,.042*a,p);
        } else {
          // [d] Valve hits its seat. Residual pressure makes a voiceless schwa.
          this.tone(at,.091,305,166,.06*a,p,"triangle",true);
          this.air(at,.043,3310,.14*a,p,true);
          this.air(at+.022,.39,510,.126*a,p);
          this.air(at+.022,.29,1490,.047*a,p);
        }
      }
    }
  }

  private envelope(t: number, duration: number, volume: number, pan: number, impact = false): GainNode {
    const ctx = this.#context!;
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner(); panner.pan.value = pan;
    // A future attack can be cancelled before it starts. Never let that
    // expose Web Audio's default unity gain underneath the automation.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    // Crossfade sustained room tones over one second at the cycle boundary.
    const bed = duration > cycleSeconds;
    if (impact) {
      gain.gain.linearRampToValueAtTime(volume, t + .002);
      gain.gain.linearRampToValueAtTime(volume * .18, t + duration * .37);
    } else {
      gain.gain.linearRampToValueAtTime(volume, t + (bed ? duration - cycleSeconds : Math.min(.08, duration * .2)));
      gain.gain.setValueAtTime(volume, t + (bed ? cycleSeconds : duration * .65));
    }
    gain.gain.linearRampToValueAtTime(0, t + duration);
    gain.connect(panner); panner.connect(this.#master!);
    this.#envelopes.add(gain);
    if (this.#recordSolo) this.#solo.add(gain);
    else if (duration < 1) this.#ambientParts.add(gain);
    window.setTimeout(() => { gain.disconnect(); panner.disconnect(); this.#envelopes.delete(gain); this.#solo.delete(gain); this.#ambientParts.delete(gain); }, (t - ctx.currentTime + duration + .2) * 1000);
    return gain;
  }

  private tone(t: number, d: number, from: number, to: number, volume: number, pan: number, type: OscillatorType, impact = false): GainNode {
    const ctx = this.#context!;
    const osc = ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + d);
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = impact ? 3400 : 1100;
    const out = this.envelope(t, d, volume, pan, impact);
    osc.connect(filter); filter.connect(out);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); };
    osc.start(t); osc.stop(t + d);
    return out;
  }

  private air(t: number, d: number, frequency: number, volume: number, pan: number, impact = false): void {
    const ctx = this.#context!;
    const source = ctx.createBufferSource(); source.buffer = this.#noise!; source.loop = d > 2;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = .8;
    source.connect(filter); filter.connect(this.envelope(t, d, volume, pan, impact));
    source.onended = () => { source.disconnect(); filter.disconnect(); };
    this.#offset = (this.#offset + .173) % 1;
    source.start(t, this.#offset); source.stop(t + d);
  }

  // Underfoot, well below the mechanical voices. Each boot has its own sole.
  step(pan: number, heel: boolean): void {
    if (!this.#context || this.silent || this.#muted) return;
    const t = this.#context.currentTime;
    this.tone(t, .12, heel ? 145 : 132, 68, .033, pan, "triangle", true);
    this.air(t + .014, .095, heel ? 780 : 610, .069, pan, true);
  }

  play(id: SoundId, volume = .28): void {
    if (this.#muted || (this.silent && id !== "door")) return;
    const t = this.#context?.currentTime ?? 0;
    if (id === "knuckles") {
      if (!this.#context) return;
      // A hesitant first attempt, then exactly the timing of Mike's phrase.
      for (const repeat of [false, true]) {
        machines.mike.starts.forEach((offset, i) => {
          const at = t + offset + (repeat ? 1.38 : [0,.04,-.09][i]);
          const weight = [1,.64,.87][i] * (repeat ? .85 : 1);
          this.tone(at,.15,235,164,.097*weight,.05,"triangle",true);
          this.tone(at,.19,597,584,.033*weight,.05,"sine",true);
          this.air(at,.044,990,.18*weight,.05,true);
        });
      }
      return;
    }
    if (id === "hum") {
      if (!this.#context) return;
      // Enter just flat, find the fan's pitch, hang on after it stops.
      for (const [multiple, level] of [[1,.041],[2,.018],[3,.009]]) {
        this.tone(t+.19, 1.26, 158*multiple, 165*multiple, level, .08, "sine");
      }
      return;
    }
    if (id === "key" || id === "switch" || id === "cup" || id === "casing" || id === "scanner") {
      if (!this.#context) return;
      if (id === "key") {
        this.air(t,.095,880,.16,-.46,true);
        this.tone(t+.061,.094,540,173,.054,-.46,"triangle",true);
        this.air(t+.062,.043,2410,.24,-.46,true);
      } else if (id === "cup") {
        this.tone(t,.14,260,122,.068,-.44,"sine",true);
        this.tone(t+.01,.35,1383,1383,.026,-.44,"sine",true);
        this.tone(t+.01,.23,2126,2126,.01,-.44,"sine",true);
      } else if (id === "casing") {
        // The box is inert. Only the centred ceiling fan comes into focus.
        this.tone(t,4.5,164.8,164.8,.021,0,"sine");
        this.air(t,4.5,1180,.046,0);
      } else if (id === "scanner") {
        this.tone(t,.109,1174,1174,.041,0,"sine");
      } else {
        this.air(t,.055,2570,.27,0,true);
        this.tone(t+.021,.108,350,144,.08,0,"triangle",true);
      }
      return;
    }
    this.#active.get(id)?.pause();
    const path = id === "clack" ? contactFiles[this.#contact++ % contactFiles.length] : paths[id];
    const audio = new Audio(path);
    const trim = {click: .28, clack: 1.65, clank: .23, steam: .77, ticker: .3, beep: .25, door: 1.18};
    if (id === "steam") audio.currentTime = .57;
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
