import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { sceneOne } from "./sceneOne";
import { sceneTwo } from "./sceneTwo";
import { modernScene, finalScene, nightScene, morningScene } from "./laterScenes";
import { lineText } from "../engine/recollection";
import { machines } from "../engine/machines";
import type { Line } from "../engine/types";

const scenes = [sceneOne, sceneTwo, modernScene, finalScene, nightScene, morningScene];
function flatten(lines: Line[]): Line[] {
  return lines.flatMap(line => [line, ...flatten(line.choices?.flatMap(c => c.response ?? []) ?? [])]);
}

describe("complete stage play", () => {
  it("keeps the career count and resets for the successor", () => {
    expect(scenes.slice(0, 4).map(s => s.subtitle.match(/DAY ([\d,]+)/)?.[1])).toEqual(["9,997", "9,998", "9,999", "10,000"]);
    expect(morningScene.subtitle).toContain("DAY 1");
  });
  it("keeps every choice local and gives each at least two response beats", () => {
    for (const scene of scenes) for (const hotspot of scene.hotspots) {
      const choices = flatten(hotspot.lines).flatMap(l => l.choices ?? []);
      expect(choices.length).toBeGreaterThanOrEqual(3);
      expect(choices.every(c => (c.response?.length ?? 0) >= 2)).toBe(true);
      expect(choices.every(c => !flatten(c.response ?? []).some(l => l.cue))).toBe(true);
    }
  });
  it("uses canonical IPA and valid machine parts, including on revisits", () => {
    for (const scene of scenes) {
      const stops = scene.hotspots.flatMap(h => [...h.lines, ...(h.revisit ?? [])]);
      for (const line of flatten([...scene.intro, ...stops, ...scene.outro])) {
        if (line.voice) {
          const allowed = line.voice === "mike" && scene.faultIndicator
            ? [machines.mike.ipa, machines.mike.broken] : [machines[line.voice].ipa];
          expect(allowed).toContain(line.text);
        }
        if (line.audition?.part !== undefined) {
          expect(machines[line.audition.id].parts[line.audition.part]).toBeTruthy();
        }
      }
    }
  });
  it("teaches the contact, tests it while missing, then restores the same sound", () => {
    const contact = (line: Line) => line.audition?.id === "mike" && line.audition.part === 2;
    const lesson = sceneOne.hotspots.find(h => h.id === "cabinet-b")!.lines;
    const repair = sceneTwo.hotspots.find(h => h.clearsFault)!.lines;
    expect(lesson.some(contact)).toBe(true);
    expect(repair.filter(line => line.voice).map(line => line.text)).toEqual([machines.mike.broken, machines.mike.ipa]);
    const seat = repair.findIndex(line => line.mechanism === "seat");
    expect(repair.slice(0, seat).some(contact)).toBe(true);
    const restored = repair.findIndex(line => line.cue === "repair");
    expect(restored).toBeGreaterThan(seat);
    expect(repair.slice(restored).some(contact)).toBe(true);
    expect(repair.slice(restored).some(line => line.compare === "repair" && line.voice === "mike")).toBe(true);
  });
  it("saves the final handoff for the player and leaves Jerry silent after it", () => {
    const cut = finalScene.outro.findIndex(line => line.cue === "sacrifice");
    expect(finalScene.outro[cut - 1]).toMatchObject({voice: "jerry", action: expect.any(String)});
    const after = [...finalScene.outro.slice(cut), ...nightScene.intro, ...morningScene.intro];
    expect(after.some(l => l.voice === "jerry" || l.audition?.id === "jerry")).toBe(false);
    expect(after.filter(l => l.voice).map(l => l.voice)).toEqual(["mike", "linda"]);
  });
  it("gives each remembered choice a later echo on every visit order", () => {
    // Only count later scenes and the current outro, never another freely ordered stop.
    scenes.forEach((scene, index) => {
      const later = flatten([...scene.outro, ...scenes.slice(index + 1).flatMap(s =>
        [...s.intro, ...s.hotspots.flatMap(h => h.lines), ...s.outro])]);
      for (const h of scene.hotspots) for (const line of flatten(h.lines)) {
        for (const {memory} of line.choices ?? []) {
          if (!memory) continue;
          const match = later.some(l => l.recollection?.key === memory.key &&
            l.recollection.versions[memory.value]);
          expect(match, memory.key + ": " + memory.value).toBe(true);
        }
      }
    });
  });
  it("has all referenced artwork locally", () => {
    for (const scene of scenes) {
      if (scene.room) expect(existsSync(`public${scene.room}`)).toBe(true);
      for (const h of scene.hotspots) expect(existsSync(`public${h.closeup}`)).toBe(true);
    }
  });
  it("clears the ordinary fault but does not falsely award harmony", () => {
    const mike = sceneTwo.hotspots.find(h => h.clearsFault)!;
    expect(mike.lines.some(l => l.cue === "repair")).toBe(true);
    expect(mike.lines.some(l => l.cue === "harmony")).toBe(false);
    expect(finalScene.outro.map(l => l.cue).filter(Boolean)).toEqual(["approach", "sacrifice", "transfer", "return", "leave"]);
    expect(nightScene.intro[0].cue).toBe("harmony");
    expect(morningScene.intro.some(l => l.cue === "shutdown")).toBe(true);
  });
  it("recalls prior interpretations but gracefully defaults without them", () => {
    const line = sceneTwo.hotspots[0].lines.find(l => l.recollection)!;
    expect(lineText(line, {})).toBe(line.text);
    expect(lineText(line, {search_language: "the inherited name"})).toContain("swallow");
    expect(lineText(line, {search_language: "the failing sound"})).toContain("video");
    expect(lineText(line, {search_language: "unrecognized"})).toBe(line.text);
  });
});
