export type MachineId = "jerry" | "mike" | "linda";

/** Approximate heard syllables, not claims that machinery speaks human words. */
export const machines = {
  jerry: { name: "Jerry", ipa: "[d͡ʒ · ɛɹ · i]", x: -.55,
    parts: ["Tape gate", "Capstan", "Index reed"], starts: [0,.22,.82],
    function: "Tape gate → rough capstan → high index tone" },
  mike: { name: "Mike", ipa: "[mː · aɪ̯ · k]", broken: "[mː · aɪ̯ · …]", x: 0,
    parts: ["Transformer", "Sweep", "Contact"], starts: [0,.46,1.1],
    function: "Transformer hum → sweeping oscillator → timing contact" },
  linda: { name: "Linda", ipa: "[lɪ · nː · də̥]", x: .55,
    parts: ["Intake", "Fan", "Valve"], starts: [0,.42,.94],
    function: "Intake whistle → fan drone → valve release" },
} as const;

export function machineForHotspot(id: string): MachineId | undefined {
  return ({ "cabinet-a": "jerry", "cabinet-b": "mike", "cabinet-c": "linda" } as Record<string, MachineId>)[id];
}
