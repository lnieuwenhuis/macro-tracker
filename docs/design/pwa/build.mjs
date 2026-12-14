// Build a portable review file with no server or runtime dependencies.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";

const read = name => readFile(new URL(name, import.meta.url), "utf8");
const data = async name => JSON.parse(await read(name + ".json"));
const screens = await data("screens");
screens.unshift({
  id: "landing", title: "Landing page", section: "First visit",
  task: "Try the sample day before signing in. Would you keep using it?"
});
const concepts = {};
const ids = screens.map(s => s.id);
assert.equal(new Set(ids).size, ids.length);
for (const [author, keys, self, peer] of [
  ["Astra", "ab", "astra", "by-neon"],
  ["Neon", "cd", "neon", "by-astra"],
  ["Astra", "ef", "astra-extra", "by-neon-extra"],
]) {
  const designs = await data(self);
  const reviews = await data(peer);
  const firstVisit = await data("landing/" + self);
  const firstReview = await data("landing/" + peer);
  for (const key of keys) {
    concepts[key] = {
      ...designs[key], author,
      screens: { ...designs[key].screens, landing: firstVisit[key] },
      peer: { ...reviews[key].screens, landing: firstReview[key] },
      landing: await read("landing/" + key + ".html")
    };
  }
}
for (const [key, concept] of Object.entries(concepts)) {
  assert.ok(concept.name && concept.intent, key);
  concept.html = await read(key + ".html");
  for (const id of ids) {
    for (const source of [concept.screens, concept.peer]) {
      const row = source[id];
      assert.ok(row?.length === 6 && row.slice(0, 5).every(n =>
        Number.isInteger(n) && n >= 0 && n <= 10) && typeof row[5] === "string" && row[5].trim(),
        `Check ${key}/${id}: ${JSON.stringify(row)}`);
    }
  }
}
const payload = JSON.stringify({ screens, concepts }).replaceAll("<", "\\u003c");
const out = resolve(process.argv[2] || "Macro Tracker.html");
const template = await read("viewer.html");
assert.ok(template.includes("/*DATA*/"));
await writeFile(out, template.replace("/*DATA*/", () => payload), { flag: "wx" });
console.log(`Wrote ${screens.length} screens × ${Object.keys(concepts).length} concepts to ${out}`);
