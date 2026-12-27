export type MachineId = "jerry" | "mike" | "linda";

/** Approximate heard syllables, not claims that machinery speaks human words. */
export const machines = {
  jerry: { name: "Jerry", ipa: "[d͡ʒ · ɛɹ · i]", x: -.55,
    parts: ["Tape gate", "Capstan", "Index reed"], starts: [0,.155,.65], lengths: [.18,.54,.41],
    function: "Tape gate → rough capstan → high index tone" },
  mike: { name: "Mike", ipa: "[mː · aɪ̯ · k]", broken: "[mː · aɪ̯ · …]", x: 0,
    parts: ["Transformer", "Sweep", "Contact"], starts: [0,.34,.96], lengths: [.39,.55,.16],
    function: "Transformer hum → sweeping oscillator → timing contact" },
  linda: { name: "Linda", ipa: "[lɪ · nː · də̥]", x: .55,
    parts: ["Intake", "Fan", "Valve"], starts: [0,.36,.79], lengths: [.39,.41,.42],
    function: "Intake whistle → fan drone → valve release" },
} as const;

export const cycleSeconds = 6.4;
export const pickup = .04;
export const pulse = cycleSeconds / 8;
export const resolution = pickup + 6 * pulse;

export interface Strike {
  id: MachineId;
  part: number;
  delay: number;
  duration: number;
  rest: boolean;
}

export function phraseLength(id: MachineId, part = 2): number {
  const { starts, lengths } = machines[id];
  return starts[part] + lengths[part];
}

export function machineForHotspot(id: string): MachineId | undefined {
  return ({ "cabinet-a": "jerry", "cabinet-b": "mike", "cabinet-c": "linda" } as Record<string, MachineId>)[id];
}
