sap.ui.define([
  "sap/ui/model/json/JSONModel",
  "sap/m/VBox",
  "io/github/abasu1996/codelist/RestrictedSelect",
  "io/github/abasu1996/codelist/RestrictionEditor",
  "io/github/abasu1996/codelist/RestrictionManager"
], (JSONModel, VBox, RestrictedSelect, RestrictionEditor, RestrictionManager) => {
  "use strict";
  /* global QUnit */

  const settled = () => new Promise((resolve) => { setTimeout(resolve, 0); });
  const keys = (select) => select.getItems().map((i) => i.getKey());
  const code = (c) => ({ code: c, text: `Text ${c}` });
  const FIELDS = [
    { name: "a", label: "A", codes: ["1", "2", "3"].map(code) },
    { name: "b", label: "B", codes: ["x", "y", "z"].map(code) },
    { name: "c", label: "C", codes: ["p", "q"].map(code) }
  ];
  const RULES = [
    { target: "b", control: "a", allowed: { 1: ["x", "y"], 2: ["y", "z"] } },
    { target: "c", control: "b", allowed: { x: ["p"] } }
  ];
  const userSelects = (select, key) => {
    const item = select.getItemByKey(key);
    select.setSelection(item);
    select.fireChange({ selectedItem: item });
  };

  QUnit.module("RestrictedSelect and RestrictionManager", {
    async beforeEach() {
      this.model = new JSONModel({ fields: FIELDS, rules: RULES, record: {} });
      this.cleared = [];
      // Selects are created before their manager on purpose
      ["a", "b", "c"].forEach((field) => {
        this[field] = new RestrictedSelect({ manager: "rules", field, selectedKey: `{/record/${field}}` });
      });
      this.manager = new RestrictionManager("rules", {
        fields: "{/fields}",
        restrictions: "{/rules}",
        valuesCleared: (event) => this.cleared.push(event.getParameters())
      });
      this.box = new VBox({ items: [this.a, this.b, this.c], dependents: [this.manager] });
      this.box.setModel(this.model);
      this.box.placeAt("qunit-fixture");
      await settled();
    },
    afterEach() {
      this.box.destroy();
      this.model.destroy();
    }
  });

  QUnit.test("shows all codes plus an empty item initially", function (assert) {
    assert.deepEqual(keys(this.b), ["", "x", "y", "z"]);
  });

  QUnit.test("restricts after a user change", function (assert) {
    userSelects(this.a, "2");
    assert.deepEqual(keys(this.b), ["", "y", "z"]);
    assert.strictEqual(this.model.getProperty("/record/a"), "2");
  });

  QUnit.test("keeps a value that is still allowed when the list shifts", async function (assert) {
    userSelects(this.a, "1");
    userSelects(this.b, "y");
    userSelects(this.a, "2");
    await settled();
    assert.strictEqual(this.b.getSelectedKey(), "y");
    assert.strictEqual(this.b.getSelectedItem().getText(), "Text y");
    assert.strictEqual(this.model.getProperty("/record/b"), "y");
    assert.strictEqual(this.cleared.length, 0);
  });

  QUnit.test("clears an invalid dependent in control and model, before the app's handler", async function (assert) {
    userSelects(this.a, "1");
    userSelects(this.b, "x");
    let seen;
    this.a.attachChange(() => { seen = this.model.getProperty("/record/b"); });
    userSelects(this.a, "2");
    await settled();
    assert.strictEqual(seen, "");
    assert.strictEqual(this.b.getSelectedKey(), "");
    assert.strictEqual(this.cleared[0].changedField, "a");
    assert.deepEqual(this.cleared[0].clearedFields, ["b"]);
  });

  QUnit.test("loading a record never clears values", async function (assert) {
    this.model.setProperty("/record", { a: "1", b: "x", c: "p" });
    await settled();
    this.model.setProperty("/record", { a: "2", b: "x", c: "q" });
    await settled();
    assert.deepEqual(this.model.getProperty("/record"), { a: "2", b: "x", c: "q" });
    assert.strictEqual(this.b.getSelectedItem().getText(), "Text x", "disallowed value stays visible");
    assert.deepEqual(this.manager.getInvalidFields(), ["b", "c"]);
    assert.strictEqual(this.cleared.length, 0);
  });

  QUnit.test("keeps the value if the record arrives before the code lists", async function (assert) {
    this.model.setProperty("/fields", []);
    this.model.setProperty("/record", { a: "1", b: "y" });
    await settled();
    this.model.setProperty("/fields", FIELDS);
    await settled();
    assert.strictEqual(this.model.getProperty("/record/b"), "y");
    assert.strictEqual(this.b.getSelectedItem().getText(), "Text y");
    assert.deepEqual(keys(this.b), ["", "x", "y"]);
  });

  QUnit.test("reacts to changed rules", async function (assert) {
    userSelects(this.a, "1");
    this.model.setProperty("/rules", [{ target: "b", control: "a", allowed: { 1: ["z"] } }]);
    await settled();
    assert.deepEqual(keys(this.b), ["", "z"]);
  });

  QUnit.test("ignores destroyed selects", async function (assert) {
    this.a.destroy();
    await settled();
    assert.deepEqual(Object.keys(this.manager.getValues()), ["b", "c"]);
  });

  QUnit.module("RestrictionEditor", {
    async beforeEach() {
      this.model = new JSONModel({ fields: FIELDS, rules: RULES });
      this.changes = 0;
      this.editor = new RestrictionEditor({
        fields: "{/fields}", restrictions: "{/rules}", change: () => { this.changes += 1; }
      });
      this.editor.setModel(this.model);
      this.editor.placeAt("qunit-fixture");
      await settled();
    },
    afterEach() {
      this.editor.destroy();
      this.model.destroy();
    }
  });

  QUnit.test("adds a restriction without modifying the original array", function (assert) {
    this.editor._state.setProperty("/target", "c");
    this.editor._state.setProperty("/control", "a");
    this.editor._add();
    assert.strictEqual(this.model.getProperty("/rules").length, 3, "two-way binding updated");
    assert.strictEqual(RULES.length, 2);
    assert.strictEqual(this.changes, 1);
    assert.strictEqual(this.editor._state.getProperty("/rules").length, 3, "rules of the new entry shown");
  });

  QUnit.test("edits rules and keeps entries for unknown codes", function (assert) {
    const rules = [{ target: "b", control: "a", allowed: { 1: ["x"], 9: ["z"] } }];
    this.model.setProperty("/rules", rules);
    this.editor._showRules(0);
    this.editor._state.setProperty("/rules/1/restricted", true);
    this.editor._state.setProperty("/rules/1/allowed", ["y"]);
    this.editor._commitRules();
    assert.deepEqual(this.model.getProperty("/rules/0/allowed"), { 1: ["x"], 2: ["y"], 9: ["z"] });
    assert.deepEqual(rules[0].allowed, { 1: ["x"], 9: ["z"] });
  });

  QUnit.test("deletes a restriction", function (assert) {
    this.editor._delete(0);
    assert.deepEqual(this.model.getProperty("/rules"), [RULES[1]]);
  });

  QUnit.start();
});
