import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { languages } from "../src/language.ts";

const PUBLIC = new URL("../public/", import.meta.url);
const read = (name: string) => readFile(new URL(name, PUBLIC), "utf8");
const load = async (name: string) => ((await import(new URL(`words/${name}.js`, PUBLIC).href)) as { default: unknown }).default;
const english = (await load("english")) as string[];
const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

test("the list has every line the app shows", async () => {
  const code = (await Promise.all(["app.js", "booking.js", "bridge.js", "habits.js", "message.js", "paper.js", "plan.js"].map(read))).join("\n");
  const used = [...code.matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1]!) as string);
  assert.ok(used.length > 50);
  for (const line of used) assert.ok(english.includes(line), `add to public/words/english.js: ${line}`);
  const calls = (await Promise.all(["../src/call.ts", "../src/server.ts"].map(read))).join("\n");
  for (const line of ["You called me", "I missed that. Say it once more?"]) assert.ok(calls.includes(line) && english.includes(line));
});

for (const file of (await readdir(new URL("words/", PUBLIC))).filter((name) => name !== "english.js")) {
  test(`${file} has every line, with the same blanks`, async () => {
    const words = (await load(file.replace(".js", ""))) as Record<string, string>;
    assert.deepEqual(english.filter((line) => !words[line]?.trim()), []);
    assert.deepEqual(Object.keys(words).filter((line) => !english.includes(line)), []);
    for (const line of english) assert.equal(blanks(words[line]!), blanks(line), line);
  });
}

test("the page offers exactly the languages the calls speak", async () => {
  const { LANGUAGES } = (await import(new URL("words.js", PUBLIC).href)) as { LANGUAGES: Record<string, string> };
  assert.deepEqual(Object.keys(LANGUAGES).sort(), Object.keys(languages).sort());
});

test("the page has the parts its code looks for", async () => {
  const page = await readFile(new URL("index.html", PUBLIC), "utf8");
  for (const file of ["app.js", "booking.js", "plan.js", "message.js"]) {
    const code = await readFile(new URL(file, PUBLIC), "utf8");
    for (const [, id] of code.matchAll(/\$\("([a-z-]+)"\)/g)) assert.ok(page.includes(`id="${id}"`), `${file} looks for #${id}`);
  }
});
