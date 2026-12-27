import type { Line } from "./types";

type Listing = [title: string, detail: string];
const searches: Record<string, [string, Listing, Listing]> = {
  "the inherited name": ["SWALLOW RELAY",
    ["Enamel swallow · pair", "One pin missing. The two birds face each other when worn correctly."],
    ["Exchange, dismantled", "All the little drawers have gone to a man who keeps bees."]],
  "the failing sound": ["CHATTERING CONTACT",
    ["Desk fan · runs quietly", "The noise in the recording is the refrigerator."],
    ["Relay in operation · video", "Volume up for proof it works. Makes the same noise every time."]],
  "the missing machine": ["LIFT CONTROLLER",
    ["Hotel call buttons", "Ground through twelve. Two sevens. No nine."],
    ["Mounting plate only", "Four holes, two inches apart. A pale rectangle where the box used to be."]],
};
const recent: [string, Listing, Listing, Listing] = ["TIMING RELAY",
  ["Timer · industrial", "Darkroom timer. Comes with a photograph of a dog."],
  ["Relay · brass", "Says RELAY in pencil on the box. Inside, a doorbell."],
  ["Old stock · sealed", "Toner cartridge. He recognizes the blue tab."]];

export class Terminal {
  private last = "";
  private reply = "";
  constructor(private readonly root: HTMLElement, private readonly playRelay: () => void) {}

  close(): void {
    this.root.hidden = true;
    this.root.replaceChildren();
    this.last = "";
  }

  show(line: Line, search: string | undefined, advance: () => void): void {
    const mode = this.root.parentElement?.dataset.screen;
    const notice = mode === "red-square";
    const screen = line.terminal ?? mode;
    if (!screen) return this.close();
    // Leave an inspected listing open through its accompanying dialogue.
    const key = [screen, search, line.action, line.message].join("/");
    if (key === this.last && !line.action) return;
    this.last = key;
    this.root.hidden = false;
    const glass = document.createElement("div");
    glass.className = "glass";
    this.root.replaceChildren(glass);
    const write = (tag: string, text: string) => {
      const row = document.createElement(tag);
      row.textContent = text;
      glass.append(row);
      return row;
    };
    const mail = notice ? "FW: MODERNIZATION" : "LOT 46";
    if (screen === "midday") {
      const [query, ...results] = searches[search ?? ""] ?? recent;
      write("header", "PARTS EXCHANGE    /    SAVED SEARCH");
      write("strong", "> " + query);
      if (search) results.push(["County surplus · Lot 46", "Six relays. Untested. Will ship at buyer’s expense."]);
      const entries = results.map(([label, description], i) => {
        const button = write("button", "0" + (i + 1) + "  " + label);
        button.onclick = () => {
          entries.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
          detail.textContent = description;
          if (search === "the failing sound" && i === 1) {
            this.playRelay();
            detail.textContent = "▶  [k k · k k k]   “Proof it works.”";
          }
        };
        return button;
      });
      const detail = write("footer", "Select a listing for details.");
      detail.setAttribute("aria-live", "polite");
    } else if (screen === "lot") {
      write("header", "COUNTY SURPLUS    /    LOT 46");
      write("strong", "Timing relays × 6");
      write("p", "Condition: untested\nBox of six    $4.00\nPostage       $6.50");
    } else if (screen === "draft" || screen === "reply") {
      write("header", screen === "reply" ? "FROM  /  COUNTY SURPLUS" :
        notice ? "TO  /  INCOMING TECHNICIAN" : "TO  /  COUNTY SURPLUS");
      write("strong", screen === "reply" ? "RE: LOT 46" : mail);
      if (screen === "reply" && line.message) this.reply = line.message;
      write("p", screen === "reply" ? this.reply : line.message ?? line.text);
    } else if (screen === "red-square") {
      write("header", "WORKS    /    CALENDAR");
      write("strong", "FINAL LEGACY SYSTEM MODERNIZATION");
      write("p", "Monday    8:00 AM\nStation 4    /    Site assessment");
      write("footer", "Recurring visits cancelled:  52");
    } else {
      write("header", "MAIL    /    STATION 4");
      write("strong", screen === "sent" ? "Sent: " + mail : "Inbox");
      write("p", "No new messages.");
      write("footer", "Watching: County surplus · Lot 46");
    }
    if (line.action) write("button", "> " + line.action).onclick = advance;
  }
}
