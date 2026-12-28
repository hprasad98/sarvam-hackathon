// Asks to send notifications, and returns the address rings go to.
export const canRing = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const text = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

const within = (seconds, promise) => Promise.race([promise, new Promise((_, fail) => setTimeout(fail, seconds * 1000, new Error("too slow")))]);

/** Call this straight from a click, or some phones won't ask. In a call, `ask` is false so nothing pops up. */
export async function askToRing(ask = true) {
  // Some browsers hide the question, and then nobody ever answers it.
  if (!canRing || (ask ? await within(60, Notification.requestPermission()) : Notification.permission) !== "granted") return undefined;
  return within(10, getAddress());
}

async function getAddress() {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch("/ring/key")).json();
  const old = await pushManager.getSubscription();
  // An address made with other keys would never ring.
  if (old && text(old.options.applicationServerKey) === publicKey) return old;
  await old?.unsubscribe();
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
}
