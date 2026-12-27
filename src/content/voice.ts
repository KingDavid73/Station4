import type { Choice, Hotspot, Line } from "../engine/types";
import { machines, type MachineId } from "../engine/machines";

export const image = (name: string) => `/assets/station4/${name}.png`;
export const aside = (text: string, extra: Partial<Line> = {}): Line => ({ text, aside: true, ...extra });
export const say = (text: string, extra: Partial<Line> = {}): Line => ({ speaker: "TECHNICIAN", text, ...extra });
/** Keep stage directions and actions fixed across each remembered version of a line. */
export const recall = (key: string, versions: Record<string, string>): Pick<Line, "recollection"> =>
  ({ recollection: { key, versions } });
export const voice = (id: MachineId, broken = false, action?: string): Line => aside(
  broken && id === "mike" ? machines.mike.broken : machines[id].ipa, { voice: id, action });
export const choice = (text: string, key: string, value: string, ...response: Line[]): Choice => ({
  text, memory: { key, value }, response,
});
export const locations: Record<string, Omit<Hotspot, "lines" | "label">> = {
  // walkTo is the centre of the planted boots, measured from bottom left.
  desk: { id: "desk", x: 2, y: 34, width: 26, height: 49, walkTo: { x: 22.3, y: 14.2 }, closeup: image("desk") },
  jerry: { id: "cabinet-a", x: 28, y: 18, width: 18, height: 58, walkTo: { x: 31, y: 30 }, closeup: image("mainframe-a"), focusEffect: "reels-3" },
  mike: { id: "cabinet-b", x: 45, y: 15, width: 20, height: 59, walkTo: { x: 49, y: 31 }, closeup: image("timing-panel-v1"), focusEffect: "lights" },
  linda: { id: "cabinet-c", x: 64, y: 17, width: 18, height: 59, walkTo: { x: 66, y: 30 }, closeup: image("mainframe-c"), focusEffect: "reels-2" },
  parts: { id: "parts", x: 81, y: 46, width: 18, height: 37, walkTo: { x: 75.8, y: 21 }, closeup: image("parts-pile") },
};
const echoes: Record<string, Line[]> = {
  desk: [aside("No new mail. He checks once more, in case the first check took a while.")],
  jerry: [voice("jerry"), say("Yes, I wrote it down.")],
  mike: [voice("mike"), aside("His thumb leaves a clean arc on the round glass.")],
  linda: [voice("linda"), aside("A loose corner of paper lifts and settles with the fan.")],
  parts: [aside("He finds the lid of a tin he threw out in April. He puts it back.")],
};
export const visit = (place: keyof typeof locations, label: string, lines: Line[], extra: Partial<Hotspot> = {}): Hotspot => ({ ...locations[place], label, lines, revisit: echoes[place], ...extra });
