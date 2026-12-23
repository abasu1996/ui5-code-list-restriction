const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "../..");
const ns = "io/github/abasu1996/codelist";
let engine;
global.sap = { ui: { define: (_deps, factory) => { engine = factory(); } } };
require(path.join(root, "src", ns, "RestrictionEngine.js"));

const { fields, restrictions } = JSON.parse(fs.readFileSync(path.join(root, "test", ns, "demo/config.json"), "utf8"));
const codes = (values, name) => engine.evaluate(fields, restrictions, values).options[name].map((c) => c.code);

test("nothing selected: all values available", () => {
  assert.equal(codes({}, "supplier").length, 4);
});

test("one control restricts the target", () => {
  assert.deepEqual(codes({ country: "DE" }, "supplier"), ["GLB", "OEM"]);
});

test("two controls are combined with AND", () => {
  assert.deepEqual(codes({ country: "IN", category: "HW" }, "supplier"), ["RSL"]);
});

test("control value without a rule does not restrict", () => {
  assert.equal(codes({ country: "US" }, "supplier").length, 4);
});

test("empty rule allows nothing", () => {
  const rules = [{ target: "supplier", control: "country", allowed: { IN: [] } }];
  assert.deepEqual(engine.evaluate(fields, rules, { country: "IN" }).options.supplier, []);
});

test("without a changed field, invalid values are reported but kept", () => {
  const result = engine.evaluate(fields, restrictions, { country: "IN", supplier: "OEM" });
  assert.equal(result.values.supplier, "OEM");
  assert.deepEqual(result.invalid, ["supplier"]);
  assert.deepEqual(result.cleared, []);
});

test("with a changed field, invalid dependents are cleared and the input is untouched", () => {
  const input = { country: "IN", supplier: "OEM", payment: "N60" };
  const result = engine.evaluate(fields, restrictions, input, "country");
  assert.deepEqual(result.cleared, ["supplier"]);
  assert.equal(result.values.payment, "N60");
  assert.equal(input.supplier, "OEM");
});

test("values that do not depend on the changed field are kept", () => {
  const result = engine.evaluate(fields, restrictions, { supplier: "OEM", payment: "N15", country: "DE" }, "payment");
  assert.deepEqual(result.cleared, []);
  assert.deepEqual(result.invalid, ["payment"]);
});

test("fields without loaded codes are not judged", () => {
  const loading = fields.map((f) => (f.name === "supplier" ? { ...f, codes: [] } : f));
  const result = engine.evaluate(loading, restrictions, { country: "IN", supplier: "OEM" }, "country");
  assert.equal(result.values.supplier, "OEM");
  assert.deepEqual(result.invalid, []);
});

test("loops are detected: self, direct and indirect", () => {
  assert.equal(engine.createsCycle(restrictions, "country", "country"), true);
  assert.equal(engine.createsCycle(restrictions, "supplier", "payment"), true);
  assert.equal(engine.createsCycle(restrictions, "country", "payment"), true);
  assert.equal(engine.createsCycle(restrictions, "payment", "country"), false);
});
