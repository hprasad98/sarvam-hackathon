// Asks to send notifications, and returns the address rings go to.
export const canRing = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const text = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** Call this straight from a click, or some phones won't ask. */
export async function askToRing() {
  if (!canRing || (await Notification.requestPermission()) !== "granted") return undefined;
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch("/ring/key")).json();
  const old = await pushManager.getSubscription();
  // An address made with other keys would never ring.
  if (old && text(old.options.applicationServerKey) === publicKey) return old;
  await old?.unsubscribe();
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
}
