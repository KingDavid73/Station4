// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { machines } from "./machines";
import { Stage } from "./stage";
import { sceneOne } from "../content/sceneOne";
import { sceneTwo } from "../content/sceneTwo";
import { modernScene, finalScene, nightScene, morningScene } from "../content/laterScenes";

vi.mock("./audio", () => ({StageAudio: class {
  startAmbience() {} setAtmosphere() {} play() {} focus() {} voice() {}
  almost() {} sacrifice() {} repair() {}
}}));

it.each([true, false])("plays through all shifts and the unattended ending (listening lesson: %s)", async (listen) => {
  vi.useFakeTimers();
  HTMLImageElement.prototype.decode = async () => {};
  const root = document.createElement("main");
  const find = (selector:string) => root.querySelector<HTMLButtonElement>(selector);
  const rooms = new Set<string>();
  let touches = 0;
  let repeated = false;
  let replayed = false;
  const heard = new Set<string>();
  const mechanisms = new Set<string>();
  const poses = new Set<string>();
  let skipped = 0;
  let mail = "";
  new Stage(root).load([sceneOne,sceneTwo,modernScene,finalScene,nightScene,morningScene]);
  find(".curtain__begin")!.click();
  try {
    for (let i=0;i<450;i++) {
      await vi.advanceTimersByTimeAsync(1000);
      const stage = find(".stage")!;
      rooms.add(stage.dataset.scene!);
      for (const actor of root.querySelectorAll<HTMLElement>(".character:not([hidden]), .new-operator--visible")) {
        poses.add(actor.dataset.pose!);
      }
      const screen = find(".terminal:not([hidden])");
      if (screen) {
        mail += screen.textContent;
        if (!stage.dataset.screen) {
          expect(stage.dataset.scene).toBe("retirement");
          expect(screen.textContent).toContain("RE: LOT 46");
        }
      }
      const current = find(".focus-frame")!.dataset.mechanism;
      if (current) mechanisms.add(current);
      const skip = find(".skip-walk:not([hidden])");
      if (!listen && skip) { skipped++; skip.click(); continue; }
      const question = find(".dialogue__speaker")?.textContent?.includes("WHO’S AT WORK");
      if (question) {
        const ipa = find(".dialogue__text")!.textContent!;
        heard.add(ipa);
        if (!replayed) {
          replayed = true;
          root.querySelectorAll<HTMLButtonElement>(".dialogue__actions button")[3].click();
          continue;
        }
      }
      if (!listen && find(".dialogue__choice")?.textContent?.includes("back turned")) {
        find(".dialogue__choice:last-child")!.click();
        continue;
      }
      if (stage.classList.contains("stage--shutdown") && find(".ending--visible")) break;
      const marker = find(".touch-point:not([hidden])");
      if (marker) { touches++; marker.click(); continue; }
      const button = find(".dialogue__actions button") ?? find(".ending--visible button:enabled:not([hidden])");
      if (button) { button.click(); continue; }
      const again = find(".hotspot--complete:enabled");
      if (!repeated && again) { repeated = true; again.click(); continue; }
      find(listen ? ".hotspot:enabled:not(.hotspot--complete)" : ".round-list li:not(.complete) button:enabled")?.click();
    }
    expect(repeated).toBe(true);
    expect(touches).toBe(6);
    expect(rooms.size).toBe(6);
    expect(poses).toEqual(new Set(["technician-desk-v2", "technician-gestures",
      "technician-walk-v4", "operator-service", "technician-departure"]));
    expect(heard).toEqual(new Set(listen ? Object.values(machines).map(m => m.ipa) : []));
    expect(replayed).toBe(listen);
    if (!listen) expect(skipped).toBeGreaterThan(10);
    expect(mechanisms).toEqual(new Set(["delay", "lift", "seat"]));
    expect(mail).toContain("SWALLOW RELAY");
    expect(mail).toContain("Sent: LOT 46");
    expect(mail).toContain("The light switch is behind the coat.");
    expect(mail).toContain("Sorry, already stripped.");
    expect(find(".stage--shutdown .ending--visible")).toBeTruthy();
  } finally { vi.useRealTimers(); }
});
