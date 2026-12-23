/** Every German text of the page has an English one. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { english } from "../site/english.mjs";
import { TUTORIAL } from "../emulator/src/tutorial.mjs";

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const GERMAN = /[äöüß]|\b(der|die|das|und|ist|nicht|mit|auf|dein\w*|eine?\w*|wähl\w*|drück\w*|kein\w*|speichern|laden|leeren|weiter|zurück)\b/i;
test("the page's texts and labels", () => {
  const html = (read("site/body.html") + read("emulator/src/body.html")).replace(/<(pre|code)[\s\S]*?<\/\1>/g, "<x>").replace(/&#8209;/g, "-").replace(/&lt;/g, "‹").replace(/&gt;/g, "›").replace(/&minus;/g, "-");
  const texts = [...html.split(/<[^>]*>/), ...[...html.matchAll(/(?:aria-label|alt)="([^"]*)"/g)].map(m => m[1])];
  assert.deepEqual(texts.filter(t => GERMAN.test(t) && english(t) === null).map(t => t.trim()), []);
});
test("the tutorial and what the scripts say", () => {
  for (const t of TUTORIAL) for (const s of [t.here, t.device]) assert.ok(english(s), s);
  const said = ["emulator/src/face.js", "site/page.js", "site/bau.mjs"].flatMap(f => [...read(f).matchAll(/"([^"\\]{4,})"/g)].map(m => m[1])).filter(s => GERMAN.test(s) && !/[<>{}=]/.test(s));
  assert.deepEqual(said.filter(s => english(s) === null), []);
});
