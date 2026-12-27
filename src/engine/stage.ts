import { StageAudio } from "./audio";
import { Dialogue } from "./dialogue";
import { dressRoom, Indicators } from "./staging";
import { Performer, preloadCast, reducedMotion } from "./performer";
import { Terminal } from "./terminal";
import { StoryState } from "./state";
import { machineForHotspot, resolution } from "./machines";
import type { Hotspot, Line, Scene, StagePoint } from "./types";

const wait = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export class Stage {
  private readonly state = new StoryState();
  private readonly audio: StageAudio;
  private readonly stage: HTMLElement;
  private readonly hotspotLayer: HTMLElement;
  private readonly spotlight: HTMLElement;
  private readonly character: HTMLElement;
  private readonly technician: Performer;
  private readonly successor: Performer;
  private readonly dialogue: Dialogue;
  private readonly closeup: HTMLImageElement;
  private readonly focusLayer: HTMLElement;
  private readonly focusFrame: HTMLElement;
  private readonly checklist: HTMLElement;
  private readonly begin: HTMLButtonElement;
  private readonly curtain: HTMLElement;
  private readonly nextScene: HTMLButtonElement;
  private busy = false;
  private scene?: Scene;
  private scenes: Scene[] = [];
  private sceneIndex = 0;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = this.markup();
    this.stage = this.required(".stage");
    dressRoom(this.stage);
    this.audio = new StageAudio(new Indicators(this.stage));
    this.hotspotLayer = this.required(".hotspots");
    this.spotlight = this.required(".spotlight");
    this.character = this.required(".character");
    this.technician = new Performer(this.character);
    this.successor = new Performer(this.required(".new-operator"));
    preloadCast();
    this.closeup = this.required<HTMLImageElement>(".closeup");
    this.focusLayer = this.required(".focus-layer");
    this.focusFrame = this.required(".focus-frame");
    this.checklist = this.required(".round-list");
    this.begin = this.required<HTMLButtonElement>(".curtain__begin");
    this.curtain = this.required(".curtain");
    this.nextScene = this.required<HTMLButtonElement>(".ending__next");
    this.dialogue = new Dialogue(
      this.required(".dialogue"),
      this.audio,
      this.state,
      (cue) => this.cue(cue),
      this.required<HTMLButtonElement>(".touch-point"),
      new Terminal(this.required(".terminal"), () => this.audio.relayClip()),
    );
    this.wireControls();
  }

  load(scenes: Scene[]): void {
    if (scenes.length === 0) throw new Error("Station 4 requires at least one scene.");
    this.scenes = scenes;
    this.sceneIndex = 0;
    this.loadScene(scenes[0]);
  }

  private loadScene(scene: Scene): void {
    this.scene = scene;
    this.state.beginScene();
    this.required(".scene-title").textContent = scene.title;
    this.required(".scene-subtitle").textContent = scene.subtitle;
    this.required(".round__title").textContent = scene.roundTitle ?? "MAINTENANCE ROUND";
    this.stage.classList.toggle("stage--fault", Boolean(scene.faultIndicator));
    this.stage.dataset.scene = scene.id;
    this.stage.classList.toggle("stage--modern", scene.atmosphere === "modern");
    this.stage.classList.toggle("stage--retirement", Boolean(scene.retirement) || scene.atmosphere === "harmony");
    this.stage.classList.remove("stage--shutdown");
    this.stage.classList.toggle("stage--departed", scene.id === "four-am");
    this.stage.classList.toggle("stage--sacrificed", scene.atmosphere === "harmony");
    if (scene.atmosphere !== "harmony") this.stage.classList.remove("stage--harmony");
    this.stage.setAttribute("aria-label", `${scene.title} machine room`);
    this.required(".new-operator").classList.remove("new-operator--visible", "new-operator--working");
    this.required<HTMLImageElement>(".room").src = scene.room ?? "/assets/station4/room.png";
    this.character.hidden = scene.character === "absent";
    if (!this.character.hidden) this.atDesk();
    this.required(".round").hidden = Boolean(scene.tableau);
    this.stage.classList.toggle("stage--tableau", Boolean(scene.tableau));
    // Night's first measure starts with its cue, and carries through the cut.
    if (scene.atmosphere !== "harmony") this.audio.setAtmosphere(scene.atmosphere ?? "old", Boolean(scene.faultIndicator));
    this.required(".ending").classList.remove("ending--visible");
    this.renderHotspots(scene.hotspots);
    this.setHotspotsDisabled(true);
    this.setHint("");
    this.renderChecklist();
  }

  private wireControls(): void {
    this.begin.addEventListener("click", async () => {
      if (!this.scene || this.busy) return;
      this.busy = true;
      this.begin.disabled = true;
      this.setHotspotsDisabled(true);
      this.audio.startAmbience();
      this.curtain.classList.add("curtain--open");
      await wait(700);
      await this.dialogue.play(this.scene.intro);
      this.setHint("Choose a stop in the room or on the list. Listen for what answers.");
      this.busy = false;
      this.setHotspotsDisabled(false);
    });
    this.required<HTMLButtonElement>(".sound-toggle").addEventListener(
      "click",
      (event) => {
        const muted = this.audio.toggleMute();
        if (muted) this.dialogue.revealNotation();
        (event.currentTarget as HTMLButtonElement).textContent = muted
          ? "Sound off"
          : "Sound on";
      },
    );
    this.required<HTMLButtonElement>(".restart").addEventListener("click", () =>
      window.location.reload(),
    );
    this.nextScene.addEventListener("click", () => void this.advanceScene());
  }

  private async advanceScene(): Promise<void> {
    const next = this.scenes[this.sceneIndex + 1];
    if (!next) return;
    this.busy = true;
    this.nextScene.disabled = true;
    this.required(".ending").classList.remove("ending--visible");
    this.dark();
    await wait(500);
    this.sceneIndex += 1;
    this.loadScene(next);
    this.setHint("");
    await wait(450);
    await this.dialogue.play(next.intro);
    if (next.id === "four-am") {
      await this.advanceScene();
      return;
    }
    if (next.tableau) {
      this.showEnding();
      this.nextScene.disabled = false;
      return;
    }
    this.setHint("");
    this.busy = false;
    this.nextScene.disabled = false;
    this.setHotspotsDisabled(false);
  }

  private renderHotspots(hotspots: Hotspot[]): void {
    this.hotspotLayer.replaceChildren();
    for (const hotspot of hotspots) {
      const button = document.createElement("button");
      button.className = "hotspot";
      button.dataset.id = hotspot.id;
      button.setAttribute("aria-label", hotspot.label);
      Object.assign(button.style, {
        left: `${hotspot.x}%`,
        top: `${hotspot.y}%`,
        width: `${hotspot.width}%`,
        height: `${hotspot.height}%`,
      });
      const label = document.createElement("span");
      label.textContent = hotspot.label;
      button.append(label);
      button.addEventListener("pointerenter", () => {
        if (!this.busy) this.light(hotspot);
      });
      button.addEventListener("pointerleave", () => {
        if (!this.busy) this.dark();
      });
      button.addEventListener("focus", () => {
        if (!this.busy) this.light(hotspot);
      });
      button.addEventListener("blur", () => {
        if (!this.busy) this.dark();
      });
      button.addEventListener("click", () => void this.interact(hotspot, button));
      this.hotspotLayer.append(button);
    }
  }

  private async interact(
    hotspot: Hotspot,
    button: HTMLButtonElement,
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.light(hotspot);
    this.setHotspotsDisabled(true);
    this.setHint("");
    const cabinet = machineForHotspot(hotspot.id);
    this.audio.focus(cabinet);
    this.closeup.src = hotspot.closeup;
    if (hotspot.id !== "desk") {
      await this.walk(hotspot.walkTo);
      this.technician.inspect(hotspot.id);
      await wait(600);
      this.audio.play("clack", 0.2);
      await wait(hotspot.id === "parts" ? 1080 : 800);
    }
    await this.closeup.decode().catch(() => undefined);
    if (this.closeup.naturalHeight) this.focusFrame.style.setProperty("--art-ratio", String(this.closeup.naturalWidth / this.closeup.naturalHeight));
    this.closeup.alt = `${hotspot.label}, inspected at close range`;
    this.focusFrame.dataset.effect = hotspot.focusEffect ?? "object";
    this.focusFrame.dataset.machine = cabinet ?? "";
    delete this.focusFrame.dataset.mechanism;
    this.focusLayer.classList.toggle("focus-layer--machine", Boolean(hotspot.focusEffect));
    this.focusLayer.classList.toggle("focus-layer--panel", hotspot.closeup.includes("timing-panel"));
    this.focusLayer.classList.toggle("focus-layer--tea", hotspot.id === "desk" && !!this.scene?.retirement);
    this.focusLayer.classList.add("focus-layer--visible");
    const repeat = this.state.isComplete(hotspot.id);
    if (hotspot.id === "desk" && !this.scene?.retirement) {
      this.stage.dataset.screen = repeat ? "inbox" : this.scene?.id;
    }
    await this.dialogue.play(repeat ? hotspot.revisit ?? [{ text: "He stays a moment longer.", aside: true }] : hotspot.lines);
    delete this.stage.dataset.screen;
    this.focusLayer.classList.remove("focus-layer--visible");
    this.audio.focus();
    if (hotspot.clearsFault) this.stage.classList.remove("stage--fault");
    this.state.complete(hotspot.id);
    button.classList.add("hotspot--complete");
    button.querySelector("span")?.setAttribute("data-complete", "✓");
    this.renderChecklist();
    if (hotspot.id !== "desk") {
      this.technician.release(hotspot.id === "parts");
      if (!reducedMotion()) await wait(hotspot.id === "parts" ? 780 : 360);
      await this.walk(this.desk);
      this.atDesk();
    }
    this.dark();
    if (this.scene && this.state.completedCount === this.scene.hotspots.length) {
      await wait(300);
      this.busy = true;
      this.light({ ...hotspot, x: 4, y: 28, width: 23, height: 45 });
      this.setHint("");
      if (this.scene.retirement) this.required(".round").hidden = true;
      if (this.scene.id === "midday") {
        this.technician.listen();
        await this.dialogue.listeningLesson();
        this.atDesk();
      }
      await this.dialogue.play(this.scene.outro);
      if (this.scene.retirement) {
        this.dark();
        await wait(1200);
        await this.advanceScene();
        return;
      }
      this.showEnding();
    } else {
      this.busy = false;
      this.setHotspotsDisabled(false);
      this.setHint("");
    }
  }

  private showEnding(): void {
    const ending = this.scene?.ending;
    this.required(".ending strong").textContent = ending?.title ?? "SHIFT COMPLETE";
    this.required(".ending span").textContent = ending?.text ?? "";
    const hasNext = this.sceneIndex < this.scenes.length - 1;
    this.nextScene.textContent = ending?.nextLabel ?? "Begin next shift";
    this.nextScene.hidden = !hasNext;
    this.required(".round").hidden = true;
    this.required(".ending").classList.toggle("ending--quiet", Boolean(this.scene?.tableau) || this.scene?.id === "retirement");
    this.required(".ending").classList.add("ending--visible");
    if (hasNext) {
      this.nextScene.disabled = false;
      this.nextScene.focus({ preventScroll: true });
    }
    this.dark();
    this.setHint("");
  }

  private async cue(cue: NonNullable<Line["cue"]>): Promise<void> {
    if (cue === "almost") this.audio.almost();
    if (cue === "approach" || cue === "transfer" || cue === "return") {
      const id = cue === "approach" ? "cabinet-a" : cue === "transfer" ? "cabinet-b" : "desk";
      const stop = this.scene!.hotspots.find(h => h.id === id)!;
      this.audio.focus(machineForHotspot(id));
      this.light(stop);
      await this.walk(stop.walkTo, false);
      if (id === "desk") this.atDesk();
      else this.technician.inspect(id);
      await wait(1300);
      if (cue === "transfer") this.audio.transfer();
    }
    if (cue === "repair") {
      await wait(reducedMotion() ? 230 : 460);
      this.stage.classList.remove("stage--fault");
      this.audio.repair();
    }
    if (cue === "sacrifice") { this.stage.classList.add("stage--sacrificed"); this.audio.sacrifice(); }
    if (cue === "leave") {
      this.audio.play("switch");
      this.dark();
      this.stage.classList.add("stage--departed");
      this.technician.lookBack();
      await wait(1600);
      this.technician.leave();
      this.character.style.setProperty("--walk-duration", "3000ms");
      this.character.style.left = "-10%";
      window.setTimeout(() => { this.character.hidden = true; }, 3000);
    }
    if (cue === "operator-enter") {
      const actor = this.required(".new-operator");
      actor.classList.add("new-operator--visible");
      if (this.scene?.id === "modern") {
        this.successor.carry(false);
        if (!reducedMotion()) await wait(2050);
        this.successor.hold();
      } else this.successor.write();
    }
    if (cue === "operator-work") {
      this.successor.exchange();
      await wait(reducedMotion() ? 160 : 680);
      this.audio.play("clack");
      this.required(".new-operator").classList.add("new-operator--working");
      await wait(reducedMotion() ? 280 : 1390);
      this.audio.play("scanner");
    }
    if (cue === "operator-leave") {
      this.successor.carry(true);
      this.required(".new-operator").classList.remove("new-operator--visible");
      window.setTimeout(() => this.successor.hold(), 2050);
    }
    if (cue === "harmony") {
      this.audio.setAtmosphere("harmony");
      await wait(resolution * 1000);
      this.stage.classList.add("stage--harmony", "stage--sacrificed");
    }
    if (cue === "shutdown") {
      this.stage.classList.add("stage--shutdown");
      this.stage.classList.remove("stage--harmony");
      this.audio.play("clack", .38);
      this.audio.setAtmosphere("silent");
      await wait(1400);
      this.stage.classList.add("stage--last-listener");
      this.successor.write(true);
    }
    if (cue === "last-door") {
      this.required(".new-operator").classList.remove("new-operator--visible");
      await wait(900);
      this.stage.classList.remove("stage--last-listener");
    }
  }

  private async walk(destination: StagePoint, skippable = true): Promise<void> {
    const current: StagePoint = {
      x: Number(this.character.dataset.x),
      y: Number(this.character.dataset.y),
    };
    const distance = Math.hypot(
      destination.x - current.x,
      (destination.y - current.y) * 9 / 16,
    );
    if (distance < 0.5) {
      await wait(220);
      return;
    }
    const duration = reducedMotion() ? 0 : Math.max(1250, distance * 74);
    const strides = this.technician.walk(destination.x - current.x, duration);
    const steps = duration ? Array.from({length: strides*2}, (_,i) => {
      const portion = i / (strides*2);
      const x = current.x + (destination.x - current.x) * portion;
      return window.setTimeout(() => this.audio.step((x-50)/55, i%2===0), portion*duration);
    }) : [];
    this.character.style.setProperty("--walk-duration", `${duration}ms`);
    this.character.style.setProperty(
      "--depth-scale",
      String(Math.max(0.91, 1 - (destination.y - this.desk.y) * .005)),
    );
    this.character.style.left = `${destination.x}%`;
    this.character.style.bottom = `${destination.y}%`;
    // Keep the staged goodbye intact; routine trips may be shortened.
    if (duration && skippable) {
      const skip = this.required<HTMLButtonElement>(".skip-walk");
      skip.hidden = false;
      skip.focus({ preventScroll: true });
      await new Promise<void>(resolve => {
        const timer = window.setTimeout(resolve, duration);
        skip.onclick = () => {
          window.clearTimeout(timer);
          this.character.getAnimations?.().forEach(animation => animation.finish());
          resolve();
        };
      });
      skip.onclick = null;
      skip.hidden = true;
    } else if (duration) await wait(duration);
    steps.forEach(timer => window.clearTimeout(timer));
    this.character.dataset.x = String(destination.x);
    this.character.dataset.y = String(destination.y);
  }

  private get desk(): StagePoint {
    return this.scene!.hotspots.find(stop => stop.id === "desk")!.walkTo;
  }

  private atDesk(): void {
    this.technician.type();
    this.character.style.setProperty("--walk-duration", "0ms");
    this.character.style.setProperty("--depth-scale", "1");
    this.character.style.left = this.desk.x + "%";
    this.character.style.bottom = this.desk.y + "%";
    this.character.dataset.x = String(this.desk.x);
    this.character.dataset.y = String(this.desk.y);
  }

  private light(hotspot: Pick<Hotspot, "x" | "y" | "width" | "height">): void {
    const x = hotspot.x + hotspot.width / 2;
    const y = hotspot.y + hotspot.height / 2;
    this.spotlight.style.setProperty("--spot-x", `${x}%`);
    this.spotlight.style.setProperty("--spot-y", `${y}%`);
    this.spotlight.classList.add("spotlight--on");
  }

  private dark(): void {
    this.spotlight.classList.remove("spotlight--on");
  }

  private renderChecklist(): void {
    if (!this.scene) return;
    this.checklist.replaceChildren(
      ...this.scene.hotspots.map((hotspot, index) => {
        const item = document.createElement("li");
        const link = document.createElement("button");
        const destination = this.hotspotLayer.children[index] as HTMLButtonElement;
        link.textContent = hotspot.label;
        link.disabled = destination.disabled;
        link.setAttribute("aria-label", (this.state.isComplete(hotspot.id) ? "Revisit " : "Visit ") + hotspot.label);
        link.onclick = () => destination.click();
        link.onfocus = link.onpointerenter = () => { if (!this.busy) this.light(hotspot); };
        link.onblur = link.onpointerleave = () => { if (!this.busy) this.dark(); };
        item.append(link);
        if (this.state.isComplete(hotspot.id)) item.className = "complete";
        return item;
      }),
    );
  }

  private setHint(text: string): void {
    this.required(".stage-hint").textContent = text;
  }

  private setHotspotsDisabled(disabled: boolean): void {
    this.stage
      .querySelectorAll<HTMLButtonElement>(".hotspot, .round-list button")
      .forEach((button) => (button.disabled = disabled));
  }

  private required<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing stage element: ${selector}`);
    return element;
  }

  private markup(): string {
    return `
      <section class="game-shell">
        <header class="hud">
          <div><div class="scene-title"></div><div class="scene-subtitle"></div></div>
          <div class="hud__controls">
            <button class="sound-toggle">Sound on</button>
            <button class="restart">Restart</button>
          </div>
        </header>
        <section class="stage" aria-label="Station 4 maintenance room">
          <img class="room" src="/assets/station4/room.png" alt="" />
          <span class="room-fault" aria-hidden="true"></span>
          <span class="room-green" aria-hidden="true"></span>
          <div class="retirement-props" aria-hidden="true"><i class="party-cake"></i><i class="party-cups"></i></div>
          <div class="desk-night" aria-hidden="true"></div>
          <div class="cabinet-silence" aria-hidden="true"></div>
          <div class="players">
            <div class="new-operator" aria-hidden="true"><div class="character__sprite"></div></div>
            <div class="character" aria-label="The technician"><div class="character__sprite"></div></div>
          </div>
          <div class="hotspots"></div>
          <div class="spotlight"></div>
          <div class="focus-layer">
            <div class="focus-frame">
              <img class="closeup" alt="" />
              <button class="touch-point" hidden></button>
              <div class="machine-effects" aria-hidden="true">
                <span class="meter-patch"></span>
                <span class="meter-hand"></span>
                <span class="timing-slot"></span>
                <span class="timing-card"></span>
                <span class="timing-knob"></span>
                <i class="reel reel--1"></i>
                <i class="reel reel--2"></i>
                <i class="reel reel--3"></i>
                <span class="lamp lamp--1"></span>
                <span class="lamp lamp--2"></span>
                <span class="lamp lamp--3"></span>
                <span class="lamp lamp--4"></span>
                <span class="lamp lamp--5"></span>
                <span class="lamp lamp--6"></span>
                <span class="fault-light"></span>
                <span class="green-light"></span>
              </div>
            </div>
          </div>
          <img class="insert insert--tongue" src="/assets/station4/tongue.png" alt="Three file marks on a brass relay, repeated in a drawing beside an ear." />
          <img class="insert insert--module" src="/assets/station4/module.png" alt="A sealed replacement module in fitted foam." />
          <div class="terminal" aria-live="polite" hidden></div>
          <div class="dialogue" aria-live="polite"></div>
          <div class="stage-hint"></div>
          <button class="skip-walk" hidden>Skip walk ›</button>
          <aside class="round">
            <div class="round__title">MIDDAY ROUND</div>
            <ul class="round-list"></ul>
          </aside>
          <div class="ending">
            <strong>SCENE ONE</strong>
            <span>The room settles into its imperfect rhythm.</span>
            <button class="ending__next" hidden>Begin next shift</button>
          </div>
        </section>
        <div class="curtain">
          <div class="curtain__card">
            <h1>STATION 4</h1>
            <button class="curtain__begin">Begin shift</button>
          </div>
        </div>
      </section>`;
  }
}
