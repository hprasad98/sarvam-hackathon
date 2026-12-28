// What the companion remembers. Lives only in this browser.
const KEY = "stay-on-the-line.notes";
const MAX_NOTES = 20;

// "Clean my desk" and "clean the desk" are the same task.
export const same = (task) =>
  (task.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) ?? []).filter((word) => !["a", "an", "the", "my"].includes(word)).join(" ");

export function notes() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** A full list drops finished tasks first, oldest first. */
function save(list) {
  const kept = [...list];
  while (kept.length > MAX_NOTES) {
    const last = kept.findLastIndex((note) => note.finished);
    kept.splice(last < 0 ? -1 : last, 1);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage is full or turned off. The call still works, it just won't be remembered.
  }
}

/** Keeps the newest note for each task, at the top. An unfinished one keeps its due date, steps and message. */
export function remember(note) {
  const { due, his, steps } = (!note.finished && forTask(note.task)) || {};
  const others = notes().filter((old) => same(old.task) !== same(note.task));
  save([{ id: `${Date.now()}`, ...note, ...(steps && { steps }), ...(due && { due }), ...(his && { his }) }, ...others]);
}

/** Tasks from a voice note or a photo, waiting to be started. The first one goes on top. `his` means he can write the message. */
export function addWaiting(tasks) {
  const saved = notes();
  const added = [];
  for (const { task, steps, due, his } of tasks) {
    if (added.some((note) => same(note.task) === same(task))) continue;
    const old = saved.find((note) => !note.finished && same(note.task) === same(task));
    added.push({ id: `${Date.now()}-${added.length}`, task, done: old?.done ?? "", next: old?.next ?? "", finished: false, steps, ...(due && { due }), ...(his && { his }) });
  }
  save([...added, ...saved.filter((old) => !added.some((note) => same(note.task) === same(old.task)))]);
  return added;
}

/** The note to pick up from, if this task was left unfinished. */
export const forTask = (task) => notes().find((note) => !note.finished && same(note.task) === same(task));

/** What they really finished before, best reminder first: this same task, then the newest. */
export const wins = (task, picked) =>
  notes()
    .filter((note) => note.task !== picked?.task && (note.finished || note.done))
    .sort((a, b) => (same(b.task) === same(task)) - (same(a.task) === same(task)))
    .slice(0, 2)
    .map((note) => (note.finished ? note.task : note.done));

export const update = (id, change) => save(notes().map((note) => (note.id === id ? { ...note, ...change } : note)));
export const forget = (id) => save(notes().filter((note) => note.id !== id));
export const forgetAll = () => save([]);
