import { machines, phraseLength, pickup, type MachineId } from "./machines";
import type { Terminal } from "./terminal";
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
    private readonly terminal: Terminal,
  ) {}

  async play(lines: Line[]): Promise<void> {
    this.root.classList.add("dialogue--visible");
    await this.sequence(lines);
    this.terminal.close();
    this.root.classList.remove("dialogue--visible");
    this.root.replaceChildren();
    this.root.removeAttribute("data-insert");
  }

  private readonly reveal = { text: "Read the notation" };

  revealNotation(): void {
    this.root.querySelector<HTMLButtonElement>(".lesson-reveal")?.click();
  }

  async listeningLesson(): Promise<void> {
    const tryIt = { text: "Listen with his back turned" };
    const finish = { text: "Put the sheet away" };
    this.root.classList.add("dialogue--visible");
    try {
      const start = await this.show({
        text: "He sets the old fitting sheet beside the keyboard. Ellis used to stand just behind his chair, pencil poised.",
        aside: true, choices: [tryIt, finish],
      });
      if (start !== tryIt) return;
      this.root.classList.add("listening");
      const ids: MachineId[] = ["jerry", "mike", "linda"];
      const remaining = [...ids];
      const clues = {
        jerry: "The little high note when the tape finds its place.",
        mike: "That hard stop. The spring coming home.",
        linda: "There’s a breath left in the valve after the fan lets up.",
      };
      const replay = { text: "Listen again" };
      const { reveal } = this;
      const prompts = ["He turns the sheet face down.", "Ellis would have tapped the pencil here.", "One space left on the sheet."];
      const names = ids.map(id => ({ text: machines[id].name }));
      while (remaining.length) {
        const [id] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
        const machine = machines[id];
        this.audio.focus(id);
        let answer: Choice | undefined;
        let notation = !this.audio.canListen;
        do {
          this.audio.voice(id);
          answer = await this.show({ speaker: "SHOP COPY  ·  WHO’S AT WORK?",
            aside: !notation,
            text: notation ? machine.ipa : prompts[ids.length - remaining.length - 1],
            choices: notation ? [...names, replay, finish] : [...names, replay, reveal, finish] });
          if (answer === reveal || !this.audio.canListen) notation = true;
        } while (answer === replay || answer === reveal);
        if (answer === finish) return;
        const guessed = ids.find(other => machines[other].name === answer?.text);
        const lead = guessed && guessed !== id
          ? { jerry: "No high note. Can’t be Jerry.", mike: "No kick at the end. Not Mike.", linda: "No air coming off it. Not Linda." }[guessed] + " " + machine.name + "."
          : machine.name + ".";
        await this.show({ speaker: "TECHNICIAN", text: lead + " " + clues[id], action: "Hear the parts" });
        await this.show({ speaker: machine.name.toUpperCase(), text: machine.ipa, voice: id,
          action: remaining.length ? "Another" : "Put the sheet away" });
      }
    } finally {
      this.audio.focus();
      this.root.classList.remove("dialogue--visible", "listening");
      this.root.replaceChildren();
    }
  }

  private async sequence(lines: Line[]): Promise<void> {
    for (const line of lines) {
      if (line.cue) {
        this.root.removeAttribute("data-insert");
        this.terminal.close();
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

    this.root.replaceChildren();
    this.root.scrollTop = 0;
    this.terminal.show(line, this.state.snapshot.memories.search_language,
      () => this.root.querySelector<HTMLButtonElement>(".dialogue__next")?.click());
    if (line.speaker) {
      const speaker = document.createElement("div");
      speaker.className = "dialogue__speaker";
      speaker.textContent = line.speaker;
      this.root.append(speaker);
    }
    const text = document.createElement("p");
    text.className = line.aside ? "dialogue__text dialogue__text--aside" : "dialogue__text";
    text.textContent = lineText(line, this.state.snapshot.memories);
    if (line.text.startsWith("[")) text.classList.add("dialogue__text--phonetic");
    const id = line.voice;
    let heldUntil = 0;
    let comparing = false;
    let playCurrent: (() => void) | undefined;
    const compare = line.compare ? document.createElement("button") : undefined;
    const replay = id ? document.createElement("button") : undefined;
    const listen = (machine: MachineId, part?: number) => {
      this.audio.voice(machine, part, comparing);
      const duration = part === undefined ? phraseLength(machine) : machines[machine].lengths[part];
      heldUntil = performance.now() + (pickup + duration) * 1000;
    };
    this.root.append(text);
    if (id && replay) {
      const machine = machines[id];
      const pieces = line.text.slice(1,-1).split(" · ");
      text.classList.add("score");
      text.dataset.voice = id;
      const buttons = machine.parts.map((_part,i) => {
        const key = document.createElement("button");
        key.onclick = () => listen(id, i);
        return key;
      });
      text.replaceChildren(...buttons);
      const playVersion = (alternate: boolean) => {
        comparing = alternate;
        if (compare) {
          compare.setAttribute("aria-pressed", String(alternate));
          replay.setAttribute("aria-pressed", String(!alternate));
        }
        const rest = comparing || pieces[2] === "…";
        buttons.forEach((button,i) => {
          const missing = rest && i === 2;
          button.classList.toggle("rest", missing);
          const symbol = document.createElement("span");
          symbol.textContent = missing ? "[…]" : "[" + pieces[i] + "]";
          button.replaceChildren(symbol, machine.parts[i] + (missing ? " · silent" : ""));
        });
        listen(id);
      };
      replay.textContent = line.compare === "felt" ? "Without felt" : line.compare === "repair" ? "After repair" : "Listen again";
      playCurrent = () => playVersion(false);
      replay.onclick = playCurrent;
      if (compare) {
        compare.textContent = line.compare === "felt" ? "With felt" : "Before repair";
        compare.onclick = () => playVersion(true);
      }
      playCurrent();
    }
    if (line.audition) listen(line.audition.id, line.audition.part);
    if (line.sound) this.audio.play(line.sound);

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
        next.addEventListener("click", async () => {
          if (line.mechanism) {
            this.marker.parentElement!.dataset.mechanism = line.mechanism;
            if (line.mechanism === "delay") this.audio.voice("mike", 1);
            if (line.mechanism === "seat") this.audio.play("clack");
          } else if (line.terminal === "draft" || line.terminal === "reply" && line.action) this.audio.play("key");
          // Accept a quick press, but let the catch (or its absence) land
          // before the next authored sound or movement can replace it.
          this.root.querySelectorAll("button").forEach(b => b.disabled = true);
          const finishPhrase = () => new Promise(done => window.setTimeout(done, heldUntil - performance.now()));
          if (heldUntil > performance.now()) await finishPhrase();
          // The next line acknowledges a *working* machine. If the last
          // audition was its old fault, let the player hear it return first.
          if (comparing) {
            playCurrent?.();
            await finishPhrase();
          }
          resolve(undefined);
        }, { once: true });
        actions.append(next);
      }
      if (replay) actions.append(replay);
      if (compare) actions.append(compare);
      this.root.append(actions);
      actions.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    });
  }

  private choiceButton(
    choice: Choice,
    resolve: (choice: Choice) => void,
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.className = "dialogue__choice";
    if (choice === this.reveal) button.classList.add("lesson-reveal");
    button.textContent = choice.text;
    button.addEventListener("click", () => {
      if (!this.root.classList.contains("listening")) this.audio.play("click", 0.13);
      if (choice.memory) {
        this.state.remember(choice.memory.key, choice.memory.value);
      }
      resolve(choice);
    }, { once: true });
    return button;
  }
}
