sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/MessageBox",
  "sap/m/MessageToast"
], (Controller, JSONModel, MessageBox, MessageToast) => {
  "use strict";

  // The demo stores its rules in the browser. A real app would call its backend.
  const KEY = "ui5-code-list-restriction.demo";

  return Controller.extend("demo.codelist.Main", {
    onInit() {
      this._model = new JSONModel({ fields: [], restrictions: [], record: {}, dirty: false });
      this.getView().setModel(this._model);
      this._load();
    },

    async _load() {
      try {
        const response = await fetch(sap.ui.require.toUrl("demo/codelist/config.json"));
        const { fields, restrictions } = await response.json();
        this._sampleRules = restrictions;
        this._model.setProperty("/fields", fields);
        this._model.setProperty("/restrictions", JSON.parse(localStorage.getItem(KEY)) || restrictions);
      } catch (error) {
        MessageBox.error(`Could not load the demo data: ${error.message}`);
      }
    },

    _labels(names) {
      return this._model.getProperty("/fields").filter((f) => names.includes(f.name)).map((f) => f.label).join(", ");
    },

    onValuesCleared(event) {
      MessageToast.show(`Cleared because no longer allowed: ${this._labels(event.getParameter("clearedFields"))}`);
    },

    onCheck() {
      const invalid = this.byId("rules").getInvalidFields();
      if (invalid.length) {
        MessageBox.warning(`Not allowed by the current rules: ${this._labels(invalid)}`);
      } else {
        MessageToast.show("All values are allowed");
      }
    },

    onRulesChange() {
      this._model.setProperty("/dirty", true);
    },

    onSave() {
      localStorage.setItem(KEY, JSON.stringify(this._model.getProperty("/restrictions")));
      this._model.setProperty("/dirty", false);
      MessageToast.show("Restrictions saved");
    },

    onReset() {
      localStorage.removeItem(KEY);
      this._model.setProperty("/restrictions", this._sampleRules);
      this._model.setProperty("/dirty", false);
    }
  });
});
