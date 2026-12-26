// The app's own text in the chosen language. English text is the key, so anything missing still shows in English.
const KEY = "stay-on-the-line.language";
export const LANGUAGES = { en: "English", hi: "हिन्दी", bn: "বাংলা", gu: "ગુજરાતી", kn: "ಕನ್ನಡ", ml: "മലയാളം", mr: "मराठी", od: "ଓଡ଼ିଆ", pa: "ਪੰਜਾਬੀ", ta: "தமிழ்", te: "తెలుగు" };

function chosen() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved in LANGUAGES ? saved : "en";
  } catch {
    return "en"; // Storage is turned off.
  }
}

export const language = chosen();
const words = language === "en" ? {} : await import(`./words/${language}.js`).then((file) => file.default, () => ({}));

/** t("Stone {n}", { n: 3 }) */
export const t = (text, values = {}) => Object.entries(values).reduce((line, [name, value]) => line.replaceAll(`{${name}}`, () => value), words[text] ?? text);

/** Remembers the choice and shows the whole page again in that language. */
export function choose(next) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  location.reload();
}

/** Translates what is written in the page itself. Run once, before anything else fills it in. */
export function translatePage() {
  document.documentElement.lang = language;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.replace(/\s+/g, " ").trim();
    if (text && words[text]) node.nodeValue = node.nodeValue.replace(/\S[\s\S]*\S|\S/, () => words[text]);
  }
  for (const element of document.querySelectorAll("[aria-label], [title], [placeholder]"))
    for (const name of ["aria-label", "title", "placeholder"]) if (element.hasAttribute(name)) element.setAttribute(name, t(element.getAttribute(name)));
}
