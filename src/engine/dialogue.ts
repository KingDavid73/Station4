import { machines } from "./machines";
import type { Choice, Line } from "./types";
import type { StageAudio } from "./audio";
import type { StoryState } from "./state";
import { lineText } from "./recollection";

export class Dialogue {
  constructor(
    private readonly root: HTMLElement,
    private readonly audio: StageAudio,
    private readonly state: StoryState,
    private readonly onCue: (cue: NonNullable<Line["cue"]>) => Promise<void>,
    private readonly marker: HTMLButtonElement,
  ) {}

  async play(lines: Line[]): Promise<void> {
    this.root.classList.add("dialogue--visible");
    await this.sequence(lines);
    this.root.classList.remove("dialogue--visible");
    this.root.replaceChildren();
    this.root.removeAttribute("data-insert");
  }

  private async sequence(lines: Line[]): Promise<void> {
    for (const line of lines) {
      if (line.cue) {
        this.root.classList.add("dialogue--silent");
        this.root.replaceChildren();
        await this.onCue(line.cue);
      }
      const choice = await this.show(line);
      this.marker.hidden = true;
      this.marker.onclick = null;
      if (choice?.response) await this.sequence(choice.response);
    }
  }

  private show(line: Line): Promise<Choice | undefined> {
    this.root.classList.toggle("dialogue--silent", !line.text && Boolean(line.duration));
    if (line.insert) this.root.dataset.insert = line.insert;
    else this.root.removeAttribute("data-insert");
    if (line.sound) this.audio.play(line.sound);


    this.root.replaceChildren();
    if (line.speaker) {
      const speaker = document.createElement("div");
      speaker.className = "dialogue__speaker";
      speaker.textContent = line.speaker;
      this.root.append(speaker);
    }
    const text = document.createElement("p");
    text.className = line.aside ? "dialogue__text dialogue__text--aside" : "dialogue__text";
    text.textContent = lineText(line, this.state.snapshot.memories);
    const id = line.voice;
    let listen = () => {};
    if (id) {
      const machine = machines[id];
      const pieces = line.text.slice(1,-1).split(" · ");
      text.classList.add("score");
      const buttons = machine.parts.map((part,i) => {
        const key = document.createElement("button");
        const symbol = document.createElement("span");
        symbol.textContent = "[" + pieces[i] + "]";
        key.append(symbol, part + (pieces[i] === "…" ? " · silent" : ""));
        key.onclick = () => play(i);
        return key;
      });
      text.replaceChildren(...buttons);
      const play = (index?: number) => {
        if (!id) return;
        this.audio.voice(id,index);
        buttons.forEach((button,i) => {
          button.getAnimations?.().forEach(a => a.cancel());
          if (index === undefined || i === index) {
            button.animate?.([{backgroundColor:"#886430aa"},{backgroundColor:"transparent"}],
              {duration:480,delay:index === undefined ? machine.starts[i]*1000 : 0});
          }
        });
      };
      listen = () => play();
    }
    this.root.append(text);
    listen();

    if (line.duration) return new Promise(resolve => window.setTimeout(() => resolve(undefined), line.duration));

    return new Promise((resolve) => {
      const actions = document.createElement("div");
      actions.className = "dialogue__actions";
      if (line.choices) {
        line.choices.forEach((choice) =>
          actions.append(this.choiceButton(choice, resolve)),
        );
      } else {
        const next = document.createElement("button");
        next.className = "dialogue__next";
        next.textContent = line.action ?? "Continue";
        if (line.target) {
          this.marker.style.left = line.target[0] + "%";
          this.marker.style.top = line.target[1] + "%";
          this.marker.hidden = false;
          this.marker.setAttribute("aria-label", line.action!);
          this.marker.onclick = () => next.click();
        }
        next.addEventListener("click", () => {
          if (!id && !line.insert && !this.audio.silent) this.audio.play("click", 0.1);
          resolve(undefined);
        }, { once: true });
        actions.append(next);
      }
      if (line.voice) {
        const replay = document.createElement("button");
        replay.textContent = "Listen again";
        replay.onclick = listen;
        actions.append(replay);
      }
      this.root.append(actions);
      actions.querySelector<HTMLElement>("button")?.focus();
    });
  }

  private choiceButton(
    choice: Choice,
    resolve: (choice: Choice) => void,
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.className = "dialogue__choice";
    button.textContent = choice.text;
    button.addEventListener("click", () => {
      this.audio.play("click", 0.22);
      if (choice.memory) {
        this.state.remember(choice.memory.key, choice.memory.value);
      }
      resolve(choice);
    }, { once: true });
    return button;
  }
}
