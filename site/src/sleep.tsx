// The sleep timer in "Up next": one row that says how it stands, and its choices under it. What it does stands in timer.ts and listening.ts.
import { useRef, useState } from "preact/hooks";
import type { Listening } from "./listening.ts";
import { TIMES, type Timer, type Until } from "./timer.ts";

export const Moon = () => <svg class="moon" viewBox="0 0 24 24" width={18} height={18} aria-hidden="true"><path d="M21 14.200A9 9 0 1 1 9.800 3a7 7 0 0 0 11.200 11.200z" /></svg>;

/** Short, for the dock. "" while the timer is off */
export const leftOf = (timer: Timer): string => (timer.until === null ? "" : timer.until === "song" ? "This song" : `${timer.left} min`);

export function SleepTimer({ listening: { timer } }: { listening: Listening }) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  const choose = (until: Until | null) => {
    timer.set(until);
    setOpen(false);
    row.current?.focus(); // the button that was tapped goes
  };
  const choice = (until: Until | null, text: string) => <button key={text} type="button" aria-pressed={timer.until === until} onClick={() => choose(until)}>{text}</button>;
  return (
    <div class="sleep">
      <button type="button" class="check" ref={row} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Moon /> Sleep timer: {timer.until === null ? "off" : timer.until === "song" ? "end of this song" : `${timer.left} min left`}
        <svg class="fold" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
      </button>
      {open && (
        <div class="choices" role="group" aria-label="Pause the music after">
          {TIMES.map((until) => choice(until, until === "song" ? "End of this song" : `${until} min`))}
          {choice(null, "Off")}
        </div>
      )}
    </div>
  );
}
