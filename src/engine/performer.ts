// Sprite anchors measured on the source PNGs. Each frame is pinned at the
// pelvis' projection on the floor, not at the centre of a generated cell.
type Anchor = [x: number, floor: number, left?: number, right?: number];
interface Sheet {
  name: string;
  height: number; // standing figure in source pixels
  frames: Anchor[];
  dimensions?: [number, number];
  rows?: number;
}
const walk: Sheet = {
  name: "technician-walk-v4", height: 411,
  frames: [[218,433],[656,430],[1093,431],[1532,431],
    [217,875],[654,873],[1098,873],[1542,876]],
};
const gestures: Sheet = {
  name: "technician-gestures", height: 423,
  frames: [[270,434],[673,434],[1071,434],[1467,434],
    [251,873],[635,873],[1044,870],[1453,871]],
};
const desk: Sheet = {
  name: "technician-desk-v2", dimensions: [2048, 847], rows: 1, height: 650,
  frames: [[201,750],[698,750],[1235,750],[1745,750]],
};
const coat: Sheet = {
  name: "technician-departure", rows: 1, height: 693,
  frames: [[205,807,0,378],[630,807,385,875],[1088,807,892,1280],[1542,807,1290,1774]],
};
const operator: Sheet = {
  name: "operator-service", height: 411,
  frames: [[234,423],[670,423],[1100,423],[1529,423],
    [215,869],[647,869],[1080,869],[1534,869]],
};

export const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function preloadCast(): void {
  for (const sheet of [desk, walk, gestures, operator, coat]) {
    const image = new Image();
    image.src = url(sheet);
    image.decode?.().catch(() => undefined);
  }
}

const url = (sheet: Sheet) => "/assets/station4/" + sheet.name + ".png";

// One square viewport = 1.12 standing heights. Compute both the image
// registration and cell mask so neighbouring hands never peek into view.
function frame(sheet: Sheet, index: number): Keyframe {
  const [x, floor, left, right] = sheet.frames[index];
  const [width, height] = sheet.dimensions ?? [1774, 887];
  const side = sheet.height * 1.12;
  const ox = x - side / 2;
  const oy = floor + 4 - side;
  const rowHeight = height / (sheet.rows ?? 2);
  const top = Math.floor(index / 4) * rowHeight;
  const col = index % 4 * width / 4;
  const inset = (n: number) => Math.max(0, 100 * n / side) + "%";
  const mask = [top - oy, ox + side - (right ?? col + width / 4), 0, (left ?? col) - ox];
  return {
    backgroundPosition: (100 * ox / (width - side)) + "% " + (100 * oy / (height - side)) + "%",
    clipPath: "inset(" + mask.map(inset).join(" ") + ")",
    easing: "steps(1, end)",
  };
}

export class Performer {
  private animation?: Animation;
  private readonly sprite: HTMLElement;
  constructor(private readonly actor: HTMLElement) {
    this.sprite = actor.querySelector<HTMLElement>(".character__sprite")!;
  }

  private play(sheet: Sheet, frames: number[], duration: number, loop = false, mirror = false) {
    this.animation?.cancel();
    this.actor.dataset.pose = sheet.name;
    const still = frame(sheet, frames[frames.length - 1]);
    Object.assign(this.sprite.style, {
      backgroundImage: "url(" + url(sheet) + ")",
      backgroundSize: 100 * (sheet.dimensions?.[0] ?? 1774) / (sheet.height * 1.12) + "% auto",
      backgroundPosition: still.backgroundPosition,
      clipPath: still.clipPath,
      transform: mirror ? "scaleX(-1)" : "none",
    });
    if (reducedMotion() || frames.length === 1) return;
    const keys = frames.map((index, i) => ({ ...frame(sheet, index), offset: i / frames.length }));
    this.animation = this.sprite.animate?.([...keys, { ...still, offset: 1 }], {
      duration, iterations: loop ? Infinity : 1,
    });
  }

  type() {
    this.play(desk, [0,0,2,0,2,0,0,1,2,0,0,3,3,3,0], 6100, true, true);
  }

  walk(dx: number, duration: number) {
    // A stride spans two heel strikes. Keep complete strides on short trips.
    const cycles = Math.max(1, Math.round(Math.abs(dx) / 16));
    this.play(walk, [0,1,2,3,4,5,6,7], duration / cycles, true, dx < 0);
    return cycles;
  }

  inspect(id: string) {
    if (id === "parts") this.play(gestures, [4,5,5,6,6,7,7], 1610);
    else if (id === "cabinet-a") this.play(gestures, [0,1,2,2,1,3], 1400);
    else if (id === "cabinet-b") this.play(gestures, [0,1,1,3,3,1], 1400);
    else this.play(gestures, [0,1,3,3,3], 1400);
  }

  release(kneeling: boolean) {
    this.play(gestures, kneeling ? [7,6,5,4] : [1,0], kneeling ? 780 : 360);
  }

  listen() { this.play(gestures, [4], 0, false, true); }
  lookBack() { this.play(coat, [0], 0); }
  leave() { this.play(coat, [1,2,3,2], 1080, true); }
  carry(out: boolean) { this.play(operator, [0,1,2,3], 1025, true, out); }
  exchange() { this.play(operator, [4,5,6,6,6,5,4,7], 2400); }
  hold() { this.play(operator, [4], 0); }
  write(atDesk = false) { this.play(operator, [7], 0, false, atDesk); }
}
