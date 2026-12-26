import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StageAudio } from "./audio";

const nodes: { type: string; node: ReturnType<typeof node> }[] = [];
function param() { return { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() }; }
function node() { return { gain: param(), frequency: param(), pan: param(), Q: param(), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), type: "", buffer: undefined, onended: undefined }; }
function create(type: string) { const n = node(); nodes.push({ type, node: n }); return n; }
class Context {
  currentTime = 0; state = "running"; sampleRate = 800; destination = {};
  resume() { return Promise.resolve(); }
  createGain() { return create("gain"); }
  createStereoPanner() { return create("panner"); }
  createOscillator() { return create("oscillator"); }
  createBiquadFilter() { return create("filter"); }
  createBufferSource() { return create("noise"); }
  createBuffer() { return { getChannelData: () => new Float32Array(1600) }; }
}
beforeEach(() => {
  nodes.length = 0; vi.useFakeTimers();
  vi.stubGlobal("window", {setInterval, clearInterval, setTimeout});
  vi.stubGlobal("AudioContext", Context);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("machine score", () => {
  it("plays five contact strikes and no motor for the seller’s recording", async () => {
    const audio = new StageAudio();
    audio.startAmbience(); await Promise.resolve();
    const before = nodes.length;
    audio.relayClip();
    const clip = nodes.slice(before);
    expect(clip.filter(n => n.type === "noise")).toHaveLength(5);
    expect(clip.filter(n => n.type === "oscillator")).toHaveLength(0);
  });
  it("focus cancels pending phrases and excludes other voices on the next turn", async () => {
    const audio = new StageAudio(); audio.startAmbience(); await Promise.resolve();
    audio.focus("mike"); audio.voice("mike");
    const cancellations = nodes.filter(n => n.node.gain.cancelScheduledValues.mock.calls.length);
    expect(cancellations.length).toBeGreaterThan(0);
    expect(cancellations.every(n => n.node.gain.value === 0)).toBe(true);
    const before = nodes.length; vi.advanceTimersByTime(6400);
    const turn = nodes.slice(before);
    expect(turn.filter(n => n.type === "noise")).toHaveLength(1); // room air
    expect(turn.filter(n => n.type === "oscillator")).toHaveLength(3); // transformer bed
  });
  it("reserves the last chord of the repair for four o’clock", async () => {
    const audio = new StageAudio(); audio.startAmbience(); await Promise.resolve();
    const resolution = () => nodes.filter(n => n.type === "oscillator")
      .flatMap(n => n.node.frequency.setValueAtTime.mock.calls)
      .filter(([,t]) => Math.abs(t - 4.84) < .001)
      .map(([hz]) => hz);
    audio.almost();
    expect(resolution()).toEqual([]);
    audio.setAtmosphere("harmony");
    expect(resolution()).toEqual(expect.arrayContaining([220,330,440]));
  });
  it("rotates contact throws and leaves only the latch playable after shutdown", () => {
    const sounds: Sample[] = [];
    class Sample {
      constructor(readonly path: string) { sounds.push(this); }
      pause = vi.fn();
      play = vi.fn().mockResolvedValue(undefined);
      addEventListener = vi.fn();
    }
    vi.stubGlobal("Audio", Sample);
    const audio = new StageAudio();
    audio.play("clack"); audio.play("clack"); audio.play("clack");
    expect(new Set(sounds.map(s => s.path)).size).toBe(3);
    expect(sounds[1].pause).toHaveBeenCalledOnce();
    audio.setAtmosphere("silent");
    expect(sounds[2].pause).not.toHaveBeenCalled();
    audio.play("clack"); audio.play("steam"); audio.play("door");
    expect(sounds).toHaveLength(4);
    expect(sounds[3].path).toBe("/audio/door.mp3");
  });
  it("actually omits Mike's contact and restores it on repair", async () => {
    const audio = new StageAudio(); audio.setAtmosphere("old", true);
    audio.startAmbience(); await Promise.resolve();
    const count = () => nodes.filter(n => n.type === "noise").length;
    const before = count(); audio.voice("mike"); expect(count()).toBe(before);
    audio.repair(); audio.voice("mike"); expect(count()).toBe(before + 1);
  });
  it("isolates the selected part and keeps a failed contact silent", async () => {
    const audio = new StageAudio();
    audio.setAtmosphere("old",true);
    audio.startAmbience(); await Promise.resolve();
    const before = nodes.length;
    audio.voice("mike",2);
    expect(nodes.length).toBe(before);
    audio.repair();
    audio.voice("mike",2);
    expect(nodes.slice(before).filter(n => n.type === "noise")).toHaveLength(1);
    expect(nodes.slice(before).some(n => n.type === "oscillator")).toBe(false);
  });
  it("keeps the donor silent during the final harmony", async () => {
    const audio = new StageAudio(); audio.startAmbience(); await Promise.resolve();
    audio.sacrifice(); audio.setAtmosphere("harmony");
    const before = nodes.length; audio.voice("jerry"); expect(nodes.length).toBe(before);
    audio.voice("linda"); expect(nodes.length).toBeGreaterThan(before);
  });
  it("fades already scheduled sources and schedules nothing after shutdown", async () => {
    const audio = new StageAudio(); audio.startAmbience(); await Promise.resolve();
    audio.setAtmosphere("silent");
    const envelopes = nodes.filter(n => n.type === "gain").slice(1);
    expect(envelopes.length).toBeGreaterThan(0);
    expect(envelopes.every(n => n.node.gain.cancelScheduledValues.mock.calls.length > 0)).toBe(true);
    const before = nodes.length; vi.advanceTimersByTime(20000);
    expect(nodes.length).toBe(before);
  });
  it("mutes and unmutes the entire synthesized mix", () => {
    const audio = new StageAudio(); audio.startAmbience();
    expect(audio.toggleMute()).toBe(true);
    expect(nodes[0].node.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, .08);
    expect(audio.toggleMute()).toBe(false);
    expect(nodes[0].node.gain.setTargetAtTime).toHaveBeenLastCalledWith(.65, 0, .08);
  });
});
