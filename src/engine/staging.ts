import type { Strike } from "./machines";
import { reducedMotion } from "./performer";

// Register small moving pieces against the original painting, in its coordinates.
const width = 1672;
const height = 941;

const cabinets = [
  {
    id: "jerry",
    reels: [[502.5, 344, 62], [579, 344, 62], [656, 344, 62]],
    lamps: [[563, 281.5], [592, 281.5], [656, 281.5], [497, 409], [565, 409], [650, 409]],
  },
  {
    id: "mike", reels: [],
    lamps: [[803, 284], [876, 325], [876, 347], [982, 326], [913, 357], [940, 357]],
  },
  {
    id: "linda",
    reels: [[1148, 348, 62], [1227, 348, 62]],
    lamps: [[1109, 285], [1141, 285], [1109, 412], [1146, 412], [1216, 412]],
  },
];

function piece(parent: HTMLElement, className: string) {
  const element = document.createElement("div");
  element.className = className;
  parent.append(element);
  return element;
}

function place(parent: HTMLElement, name: string, x: number, y: number, diameter: number) {
  const { style } = piece(parent, name);
  style.left = `${(x - diameter / 2) * 100 / width}%`;
  style.top = `${(y - diameter / 2) * 100 / height}%`;
  style.width = `${diameter * 100 / width}%`;
  return style;
}

export function dressRoom(stage: HTMLElement): void {
  const crop = piece(stage, "room-crop");
  crop.setAttribute("aria-hidden", "true");
  const set = piece(crop, "room-set");
  set.append(...stage.querySelectorAll(".room, .room-fault, .room-green, .retirement-props, .desk-night, .cabinet-silence"));
  const old = piece(set, "room-works");
  for (const { id, lamps, reels } of cabinets) {
    const cabinet = piece(old, `works-${id}`);
    for (const [x, y, d] of reels) {
      // Rotate the painted reel itself; the lip and its shadow stay stationary.
      const style = place(cabinet, "works-reel", x, y, d);
      style.backgroundSize = `${100 * width / d}% ${100 * height / d}%`;
      style.backgroundPosition = `${100 * (x - d / 2) / (width - d)}% ${100 * (y - d / 2) / (height - d)}%`;
    }
    lamps.forEach(([x, y], index) => {
      place(cabinet, "works-lamp note-" + index % 3, x, y, 5);
    });
  }
  piece(old, "room-lamplight");
  const beam = piece(old, "desk-beam");
  for (let i = 0; i < 16; i++) {
    const mote = piece(beam, "desk-mote");
    mote.style.left = (i * 37 % 92 + 4) + "%";
    mote.style.animationDelay = -(i * 2.34) + "s";
    mote.style.animationDuration = (7 + i % 6) + "s";
  }
  piece(old, "room-screen");
  piece(old, "room-afterglow");
  const props = set.querySelector<HTMLElement>(".retirement-props");
  if (props) piece(props, "party-flask");
}

/** Score, booth lamps and panel follow the SAME attacks, including on replay.
 * Scheduled animations are owned here, never cancel reel or walk animations. */
export class Indicators {
  private live = new Set<Animation>();
  constructor(private readonly stage: HTMLElement) {}

  clear() {
    for (const animation of this.live) animation.cancel();
    this.live.clear();
  }

  strike({id, part, delay, duration, rest}: Strike) {
    const animate = (element: Element, frames: Keyframe[], length = duration) => {
      const animation = element.animate?.(frames, {delay:delay*1000, duration:length*1000});
      if (!animation) return;
      this.live.add(animation);
      animation.onfinish = () => this.live.delete(animation);
    };
    const lowMotion = reducedMotion();
    const score = this.stage.querySelector(`.score[data-voice="${id}"] button:nth-child(${part+1})`);
    if (score) {
      const mark = rest ? {borderColor:"#dfaa74"} : {backgroundColor: lowMotion ? "#604f3488" : "#946735b0"};
      animate(score, [{...mark, offset:0}, {...mark, offset:.58}, {}], Math.max(.29,duration));
    }
    if (lowMotion || rest) return;
    const flash = [{opacity:.25}, {opacity:1, offset:.09}, {opacity:.86, offset:.59}, {opacity:.12}];
    for (const bulb of this.stage.querySelectorAll(`.works-${id} .note-${part}`)) {
      animate(bulb, flash, Math.max(.24,duration));
    }
    const frame = this.stage.querySelector(`.focus-layer--visible [data-machine="${id}"]`);
    if (!frame) return;
    if (id === "mike") {
      const meter = frame.querySelector(".meter-hand")!;
      const angles = [[-51,-38,-42,-51],[-51,21,31,-51],[-51,42,-32,-51]][part];
      animate(meter, angles.map(angle => ({transform:"rotate(" + angle + "deg)"})), Math.max(.29,duration));
    } else {
      const bulbs = frame.querySelectorAll(".lamp");
      const pair = id === "jerry" ? [part*2,part*2+1] : [[0],[1],[0,1]][part];
      for (const index of pair) animate(bulbs[index],flash);
    }
  }
}
