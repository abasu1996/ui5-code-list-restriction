sap.ui.define([
  "sap/ui/core/Control",
  "sap/ui/core/Item",
  "sap/ui/core/Lib",
  "sap/ui/model/json/JSONModel",
  "sap/m/Button",
  "sap/m/Column",
  "sap/m/ColumnListItem",
  "sap/m/Label",
  "sap/m/MessageBox",
  "sap/m/MultiComboBox",
  "sap/m/OverflowToolbar",
  "sap/m/Select",
  "sap/m/Switch",
  "sap/m/Table",
  "sap/m/Text",
  "sap/m/Title",
  "sap/m/ToolbarSpacer",
  "sap/m/VBox",
  "./RestrictionEngine",
  "./library"
], (Control, Item, Library, JSONModel, Button, Column, ColumnListItem, Label, MessageBox, MultiComboBox,
  OverflowToolbar, Select, Switch, Table, Text, Title, ToolbarSpacer, VBox, RestrictionEngine) => {
  "use strict";

  const LIBRARY = "io.github.abasu1996.codelist";
  const M = "$editor"; // private model name, so that the app's own models stay usable
  const sameRestriction = (a, b) => a.target === b.target && a.control === b.control;

  /**
   * Maintenance UI for restrictions. Never modifies the given array: each edit sets a
   * new `restrictions` value (and updates a two-way binding), then fires `change`.
   */
  return Control.extend("io.github.abasu1996.codelist.RestrictionEditor", {
    metadata: {
      library: LIBRARY,
      properties: {
        /** Array of { name, label, codes: [{ code, text }] } */
        fields: { type: "object", defaultValue: null },
        /** Array of { target, control, allowed: { controlCode: [targetCode, ...] } } */
        restrictions: { type: "object", defaultValue: null }
      },
      aggregations: {
        _content: { type: "sap.ui.core.Control", multiple: false, visibility: "hidden" }
      },
      events: {
        /** Fired after the user added, changed or deleted a restriction. */
        change: { parameters: { restrictions: { type: "object" } } }
      }
    },

    renderer: {
      apiVersion: 2,
      render(rm, control) {
        rm.openStart("div", control).openEnd();
        rm.renderControl(control.getAggregation("_content"));
        rm.close("div");
      }
    },

    init() {
      this._bundle = Library.getResourceBundleFor(LIBRARY);
      this._state = new JSONModel({
        fields: [], rows: [], rules: [], codes: [], title: "", controlLabel: "", target: "", control: ""
      });
      this._table = this._createRestrictionTable();
      const content = new VBox({ items: [this._table, this._createRuleTable()] });
      content.setModel(this._state, M);
      this.setAggregation("_content", content);
    },

    exit() {
      this._state.destroy();
    },

    setFields(fields) {
      this.setProperty("fields", fields, true);
      this._state.setProperty("/fields", fields || []);
      this._sync();
      return this;
    },

    setRestrictions(restrictions) {
      this.setProperty("restrictions", restrictions, true);
      if (!this._committing) {
        this._sync();
      }
      return this;
    },

    // ---- content -------------------------------------------------------

    _text(key, args) {
      return this._bundle.getText(key, args);
    },

    _createFieldSelect(path, label) {
      return new Select({
        forceSelection: false,
        selectedKey: `{${M}>${path}}`,
        ariaLabelledBy: label,
        items: {
          path: `${M}>/fields`,
          template: new Item({ key: `{${M}>name}`, text: `{${M}>label}` }),
          templateShareable: false
        }
      });
    },

    _createRestrictionTable() {
      const restrictLabel = new Label({ text: this._text("EDITOR_RESTRICT") });
      const byLabel = new Label({ text: this._text("EDITOR_BY") });
      return new Table({
        mode: "SingleSelectMaster",
        noDataText: this._text("EDITOR_NO_DATA"),
        selectionChange: (event) => this._showRules(this._indexOf(event.getParameter("listItem"))),
        headerToolbar: new OverflowToolbar({
          content: [
            new Title({ text: this._text("EDITOR_TITLE") }),
            new ToolbarSpacer(),
            restrictLabel,
            this._createFieldSelect("/target", restrictLabel),
            byLabel,
            this._createFieldSelect("/control", byLabel),
            new Button({
              text: this._text("EDITOR_ADD"),
              type: "Emphasized",
              enabled: {
                parts: [`${M}>/target`, `${M}>/control`],
                formatter: (target, control) => !!target && !!control
              },
              press: () => this._add()
            })
          ]
        }),
        columns: [
          new Column({ header: new Text({ text: this._text("EDITOR_COL_TARGET") }) }),
          new Column({ header: new Text({ text: this._text("EDITOR_COL_CONTROL") }) }),
          new Column({ width: "4rem", hAlign: "End" })
        ],
        items: {
          path: `${M}>/rows`,
          templateShareable: false,
          template: new ColumnListItem({
            cells: [
              new Text({ text: `{${M}>target}` }),
              new Text({ text: `{${M}>control}` }),
              new Button({
                icon: "sap-icon://delete",
                type: "Transparent",
                tooltip: this._text("EDITOR_DELETE"),
                press: (event) => this._delete(this._indexOf(event.getSource()))
              })
            ]
          })
        }
      });
    },

    _createRuleTable() {
      return new Table({
        visible: { path: `${M}>/rules`, formatter: (rules) => !!rules && rules.length > 0 },
        headerToolbar: new OverflowToolbar({ content: [new Title({ text: `{${M}>/title}` })] }),
        columns: [
          new Column({ width: "25%", header: new Text({ text: `{${M}>/controlLabel}` }) }),
          new Column({ width: "8rem", header: new Text({ text: this._text("EDITOR_COL_RESTRICT") }) }),
          new Column({ header: new Text({ text: this._text("EDITOR_COL_ALLOWED") }) })
        ],
        items: {
          path: `${M}>/rules`,
          templateShareable: false,
          template: new ColumnListItem({
            vAlign: "Middle",
            cells: [
              new Text({ text: `{${M}>text}` }),
              new Switch({
                state: `{${M}>restricted}`,
                customTextOn: " ",
                customTextOff: " ",
                change: () => this._commitRules()
              }),
              new MultiComboBox({
                width: "100%",
                enabled: `{${M}>restricted}`,
                placeholder: {
                  path: `${M}>restricted`,
                  formatter: (restricted) => (restricted ? this._text("EDITOR_NONE_ALLOWED") : "")
                },
                selectedKeys: `{${M}>allowed}`,
                selectionChange: () => this._commitRules(),
                items: {
                  path: `${M}>/codes`,
                  templateShareable: false,
                  template: new Item({ key: `{${M}>code}`, text: `{${M}>text}` })
                }
              })
            ]
          })
        }
      }).addStyleClass("sapUiMediumMarginTop");
    },

    // ---- behaviour -----------------------------------------------------

    _indexOf(control) {
      return Number(control.getBindingContext(M).getPath().split("/").pop());
    },

    _field(name) {
      return (this.getFields() || []).find((f) => f.name === name) || { name, label: name, codes: [] };
    },

    _sync() {
      const restrictions = this.getRestrictions() || [];
      this._state.setProperty("/rows", restrictions.map(({ target, control }) => ({
        target: this._field(target).label,
        control: this._field(control).label
      })));
      const selected = this._selected
        ? restrictions.findIndex((r) => sameRestriction(r, this._selected))
        : -1;
      this._showRules(selected);
    },

    _showRules(index) {
      const restriction = (this.getRestrictions() || [])[index];
      this._selected = restriction ? { target: restriction.target, control: restriction.control } : null;
      // Empty the rows first so that old selections are not matched against new codes
      this._state.setProperty("/rules", []);
      this._table.removeSelections(true);
      if (!restriction) {
        return;
      }

      this._table.setSelectedItem(this._table.getItems()[index]);
      const target = this._field(restriction.target);
      const control = this._field(restriction.control);
      const allowed = restriction.allowed || {};
      this._state.setProperty("/codes", target.codes || []);
      this._state.setProperty("/title", this._text("EDITOR_RULES_TITLE", [target.label, control.label]));
      this._state.setProperty("/controlLabel", control.label);
      this._state.setProperty("/rules", (control.codes || []).map(({ code, text }) => ({
        code,
        text,
        restricted: Object.prototype.hasOwnProperty.call(allowed, code),
        allowed: [...(allowed[code] || [])]
      })));
    },

    _add() {
      const { target, control } = this._state.getData();
      const restrictions = this.getRestrictions() || [];
      let error;
      if (target === control) {
        error = "EDITOR_ERR_SELF";
      } else if (restrictions.some((r) => sameRestriction(r, { target, control }))) {
        error = "EDITOR_ERR_DUPLICATE";
      } else if (RestrictionEngine.createsCycle(restrictions, target, control)) {
        error = "EDITOR_ERR_LOOP";
      }
      if (error) {
        MessageBox.error(this._text(error));
        return;
      }

      this._state.setProperty("/target", "");
      this._state.setProperty("/control", "");
      this._selected = { target, control };
      this._commit([...restrictions, { target, control, allowed: {} }]);
      this._sync();
    },

    _delete(index) {
      this._commit((this.getRestrictions() || []).filter((_, i) => i !== index));
      this._sync();
    },

    _commitRules() {
      const rules = this._state.getProperty("/rules");
      this._commit((this.getRestrictions() || []).map((r) => {
        if (!sameRestriction(r, this._selected)) {
          return r;
        }
        // Keep entries for codes that are not in the current code list
        const allowed = { ...r.allowed };
        rules.forEach((rule) => {
          if (rule.restricted) {
            allowed[rule.code] = [...rule.allowed];
          } else {
            delete allowed[rule.code];
          }
        });
        return { ...r, allowed };
      }));
    },

    _commit(restrictions) {
      this._committing = true; // keep the open rule table while the user edits it
      try {
        this.setRestrictions(restrictions);
      } finally {
        this._committing = false;
      }
      this.fireChange({ restrictions });
    }
  });
});
