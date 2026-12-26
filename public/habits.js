// What it has learned about you. Lives only in this browser. Every change is small and can be undone.
const KEY = "stay-on-the-line.habits";
/** The only check-in gaps it may use, in minutes. src/habits.ts has the same list. */
export const CHECK_IN_MINUTES = [3, 5, 8, 12, 20];
export const HELPS = { step: "One tiny step", talk: "Talking it through", company: "Quiet company" };
const fresh = () => ({ checkIn: 8, helps: "", stuck: [] });

export function habits() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      checkIn: CHECK_IN_MINUTES.includes(saved?.checkIn) ? saved.checkIn : 8,
      helps: saved?.helps in HELPS ? saved.helps : "",
      stuck: Array.isArray(saved?.stuck) ? saved.stuck.filter(Number.isFinite).slice(-5) : [],
    };
  } catch {
    return fresh();
  }
}

export function saveHabits(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is full or turned off. It just won't learn.
  }
}

export const resetHabits = () => saveHabits(fresh());
export const isFresh = (now) => now.checkIn === 8 && !now.helps && now.stuck.length === 0;

/** The minute you usually get stuck: at least 3 of the last 5 times, within 5 minutes of each other. */
export function pattern({ stuck }) {
  const sorted = [...stuck].sort((a, b) => a - b);
  const middle = sorted[sorted.length >> 1];
  const close = sorted.filter((minute) => Math.abs(minute - middle) <= 5);
  return close.length >= 3 ? close[close.length >> 1] : undefined;
}

/** Works out what one call taught it. Returns the new habits and a plain reason for each change. */
export function learn(before, { stuckAt, checkIns = 0, useful = 0, feedback }) {
  const next = { ...before, stuck: [...before.stuck] };
  const changes = [];
  const ignored = checkIns >= 2 && useful === 0;
  const step = feedback === "more" ? -1 : feedback === "less" || (!feedback && ignored) ? 1 : 0;
  const checkIn = CHECK_IN_MINUTES[CHECK_IN_MINUTES.indexOf(before.checkIn) + step] ?? before.checkIn;
  if (checkIn !== before.checkIn) {
    next.checkIn = checkIn;
    const why = { more: "you wanted me to check on you more", less: "you said it was too much" }[feedback];
    changes.push(`I'll check in after ${checkIn} quiet minutes, not ${before.checkIn}, because ${why ?? "you didn't need my check-ins"}.`);
  }
  if (Number.isFinite(stuckAt)) {
    next.stuck = [...before.stuck, stuckAt].slice(-5);
    const now = pattern(next);
    if (now !== undefined && now !== pattern(before)) {
      changes.push(`You often get stuck about ${now} minutes in, so I'll check on you just before that.`);
    }
  }
  return { next, changes };
}
