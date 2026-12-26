// "Call me at 4": works out when, from what the person said.
import type { Line } from "./sarvam.ts";

/** Either in some minutes, or at a time on their clock. Only their browser knows what their clock says. */
export type When = { minutes: number } | { clock: string; tomorrow: boolean; /** They didn't say morning or evening. */ either: boolean };
/** What the browser booked. `reaches` is false when only the open page can ring. */
export interface Booked {
  time: string;
  reaches: boolean;
}

const ASK = `A person on a phone call says when they want to be called back, in English or an Indian language. Write only the time, in one of these forms:
in 30 = minutes from now
16:00 = a time today, in 24 hours, when they said or clearly meant morning, afternoon, evening or night
4:00 either = a time where they did not say which half of the day
tomorrow 09:00 = a time tomorrow
none = they gave no time
Morning alone means 09:00, after lunch 14:00, evening 18:00, night 21:00. Tomorrow with no time means in 1440.
Examples.
"call me in half an hour" -> in 30
"call me at 4" -> 4:00 either
"शाम को साढ़े पाँच बजे कॉल करना" -> 17:30
"ನಾಳೆ ಬೆಳಿಗ್ಗೆ ಕಾಲ್ ಮಾಡು" -> tomorrow 09:00
"remind me later" -> none
"leave it, I'll do it now" -> none`;

export function toWhen(text: string): When | undefined {
  const wait = /^in (\d{1,4})\b/i.exec(text.trim());
  if (wait) {
    const minutes = Number(wait[1]);
    return minutes >= 1 && minutes <= 1440 ? { minutes } : undefined;
  }
  const at = /^(tomorrow )?(\d{1,2}):(\d{2})( either)?/i.exec(text.trim());
  if (!at || Number(at[2]) > 23 || Number(at[3]) > 59) return undefined;
  return { clock: `${at[2]}:${at[3]}`, tomorrow: Boolean(at[1]), either: Boolean(at[4]) && Number(at[2]) <= 12 };
}

export const whenToCall = async (heard: string, chat: (system: string, lines: Line[]) => Promise<string>): Promise<When | undefined> =>
  toWhen(await chat(ASK, [{ role: "user", content: `"${heard}"` }]));

/** Checks the browser's answer, because he says the time out loud. */
export function toBooked(message: Record<string, unknown>): Booked | undefined {
  const { time, reaches } = message;
  return typeof time === "string" && /^\d{1,2}:\d{2}$/.test(time) ? { time: time.replace(/:00$/, ""), reaches: reaches === true } : undefined;
}
