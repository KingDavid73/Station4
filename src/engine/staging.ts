// Register small moving pieces against the original painting, in its coordinates.
const width = 1672;
const height = 941;

const cabinets = [
  {
    id: "jerry", offset: 40,
    reels: [[502.5, 344, 62], [579, 344, 62], [656, 344, 62]],
    lamps: [[563, 281.5], [592, 281.5], [656, 281.5], [497, 409], [565, 409], [650, 409]],
  },
  {
    id: "mike", offset: 280, reels: [],
    lamps: [[803, 284], [876, 325], [876, 347], [982, 326], [913, 357], [940, 357]],
  },
  {
    id: "linda", offset: 570,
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
  for (const { id, lamps, reels, offset } of cabinets) {
    const cabinet = piece(old, `works-${id}`);
    cabinet.style.setProperty("--pickup", `${offset}ms`);
    for (const [x, y, d] of reels) {
      // Rotate the painted reel itself; the lip and its shadow stay stationary.
      const style = place(cabinet, "works-reel", x, y, d);
      style.backgroundSize = `${100 * width / d}% ${100 * height / d}%`;
      style.backgroundPosition = `${100 * (x - d / 2) / (width - d)}% ${100 * (y - d / 2) / (height - d)}%`;
    }
    lamps.forEach(([x, y], index) => {
      const style = place(cabinet, "works-lamp", x, y, 4);
      style.setProperty("--note", `${index % 3}`);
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
