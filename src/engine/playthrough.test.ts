// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { Stage } from "./stage";
import { sceneOne } from "../content/sceneOne";
import { sceneTwo } from "../content/sceneTwo";
import { modernScene, finalScene, nightScene, morningScene } from "../content/laterScenes";

vi.mock("./audio", () => ({StageAudio: class {
  startAmbience() {} setAtmosphere() {} play() {} focus() {} voice() {}
  almost() {} sacrifice() {} repair() {}
}}));

it("plays through all shifts, including revisits, direct actions and the unattended ending", async () => {
  vi.useFakeTimers();
  HTMLImageElement.prototype.decode = async () => {};
  const root = document.createElement("main");
  const find = (selector:string) => root.querySelector<HTMLButtonElement>(selector);
  const rooms = new Set<string>();
  let touches = 0;
  let repeated = false;
  new Stage(root).load([sceneOne,sceneTwo,modernScene,finalScene,nightScene,morningScene]);
  find(".curtain__begin")!.click();
  try {
    for (let i=0;i<450;i++) {
      await vi.advanceTimersByTimeAsync(1000);
      const stage = find(".stage")!;
      rooms.add(stage.dataset.scene!);
      if (stage.classList.contains("stage--shutdown") && find(".ending--visible")) break;
      const marker = find(".touch-point:not([hidden])");
      if (marker) { touches++; marker.click(); continue; }
      const button = find(".dialogue__actions button") ?? find(".ending--visible button:enabled:not([hidden])");
      if (button) { button.click(); continue; }
      const again = find(".hotspot--complete:enabled");
      if (!repeated && again) { repeated = true; again.click(); continue; }
      find(".hotspot:enabled:not(.hotspot--complete)")?.click();
    }
    expect(repeated).toBe(true);
    expect(touches).toBe(6);
    expect(rooms.size).toBe(6);
    expect(find(".stage--shutdown .ending--visible")).toBeTruthy();
  } finally { vi.useRealTimers(); }
});
