const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm"), ts = require("typescript");
function load(file) { const c = { exports: {}, require }; vm.createContext(c); vm.runInContext(ts.transpile(fs.readFileSync(file, "utf8"), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), c); return c.exports; }
const { percentOf, formatHours } = load("app/founder-metrics.ts");

test("percentOf rounds and never divides by zero", () => {
  assert.equal(percentOf(63, 121), 52);
  assert.equal(percentOf(0, 0), 0);
  assert.equal(percentOf(5, 0), 0);
});

test("formatHours picks a readable unit", () => {
  assert.equal(formatHours(null), "No data yet");
  assert.equal(formatHours(0.5), "30 min");
  assert.equal(formatHours(5.25), "5.3 hours");
  assert.equal(formatHours(72), "3 days");
});
