import type { MachineId } from "./machines";

export type SampleId =
  | "door"
  | "beep"
  | "clack"
  | "clank"
  | "click"
  | "steam"
  | "ticker";

export type SoundId = SampleId | "key" | "cup" | "casing" | "scanner" | "switch" | "knuckles" | "hum";

export interface Choice {
  text: string;
  memory?: { key: string; value: string };
  /** A local echo: choices frame this visit, then the scene reconverges. */
  response?: Line[];
}

export interface Line {
  speaker?: string;
  text: string;
  sound?: SoundId;
  choices?: Choice[];
  aside?: boolean;
  voice?: MachineId;
  audition?: { id: MachineId; part?: 0 | 1 | 2 };
  compare?: "felt" | "repair";
  cue?: "repair" | "harmony" | "shutdown" | "leave" | "sacrifice" | "operator-enter" | "operator-work" | "operator-leave" | "approach" | "transfer" | "return" | "almost" | "last-door";
  recollection?: { key: string; versions: Record<string, string> };
  duration?: number;
  action?: string;
  terminal?: "lot" | "sent" | "reply" | "draft" | "inbox";
  message?: string;
  mechanism?: "lift" | "seat" | "delay" | "tension" | "bleed";
  insert?: "tongue" | "module";
  target?: [number, number];
}

export interface StagePoint {
  x: number;
  y: number;
}

export interface Hotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  walkTo: StagePoint;
  closeup: string;
  focusEffect?: "reels-3" | "reels-2" | "lights" | "fault-lights";
  clearsFault?: boolean;
  revisit?: Line[];
  lines: Line[];
}

export interface SceneEnding {
  title: string;
  text: string;
  nextLabel?: string;
}

export interface Scene {
  id: string;
  title: string;
  subtitle: string;
  intro: Line[];
  hotspots: Hotspot[];
  outro: Line[];
  roundTitle?: string;
  faultIndicator?: boolean;
  ending?: SceneEnding;
  room?: string;
  atmosphere?: "old" | "modern" | "harmony" | "silent";
  character?: "technician" | "absent";
  tableau?: boolean;
  retirement?: boolean;
}

export interface StorySnapshot {
  completed: string[];
  memories: Record<string, string>;
}
