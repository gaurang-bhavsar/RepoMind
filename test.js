import test from "node:test";
import assert from "node:assert/strict";
import { analyze, impact, sample } from "./public/core.js";
test("transitive impact and tests", () => {
  const links = impact(analyze(sample.files), "services/pricing.ts");
  assert.equal(links.get("server.ts"), 3);
  assert.equal(links.get("tests/orders.test.ts"), 2);
});
test("cycle", () => {
  const f = analyze([
    { path: "a.js", code: "import './b'" },
    { path: "b.js", code: "require('./a')" },
  ]);
  assert.deepEqual([...impact(f, "a.js")], [["b.js", 1]]);
});
test("python", () =>
  assert.deepEqual(
    analyze([
      { path: "app/main.py", code: "from .util import parse" },
      { path: "app/util.py", code: "def parse(): pass" },
    ])[0].deps,
    ["app/util.py"],
  ));
