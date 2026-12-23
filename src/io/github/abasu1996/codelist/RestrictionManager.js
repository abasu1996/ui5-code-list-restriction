sap.ui.define([
  "sap/ui/core/Element",
  "./RestrictionEngine",
  "./library"
], (Element, RestrictionEngine) => {
  "use strict";

  // Both are keyed by manager ID, so views may create selects before their manager.
  const managers = new Map();
  const selects = new Map();

  /**
   * Non-visual element that holds the code lists and rules, and links all
   * RestrictedSelect controls that refer to it. Use one manager per form.
   */
  const RestrictionManager = Element.extend("io.github.abasu1996.codelist.RestrictionManager", {
    metadata: {
      library: "io.github.abasu1996.codelist",
      properties: {
        /** Array of { name, label, codes: [{ code, text }] } */
        fields: { type: "object", defaultValue: null },
        /** Array of { target, control, allowed: { controlCode: [targetCode, ...] } } */
        restrictions: { type: "object", defaultValue: null }
      },
      events: {
        /** Fired after a user's change made values in other dropdowns invalid. */
        valuesCleared: {
          parameters: {
            changedField: { type: "string" },
            clearedFields: { type: "string[]" }
          }
        }
      }
    },

    init() {
      managers.set(this.getId(), this);
      this._scheduleRefresh();
    },

    exit() {
      managers.delete(this.getId());
    },

    setFields(fields) {
      this.setProperty("fields", fields, true);
      this._scheduleRefresh();
      return this;
    },

    setRestrictions(restrictions) {
      this.setProperty("restrictions", restrictions, true);
      this._scheduleRefresh();
      return this;
    },

    /** Recalculates all options. Only needed after changing fields or rules in place. */
    refresh() {
      this._applyOptions(this._evaluate().options);
      return this;
    },

    /** Current values by field name. */
    getValues() {
      return Object.fromEntries(this._getSelects().map((s) => [s.getField(), s.getSelectedKey()]));
    },

    /** Names of fields whose current value is not allowed; empty if all are fine. */
    getInvalidFields() {
      return this._evaluate().invalid;
    },

    _getSelects() {
      return [...(selects.get(this.getId()) || [])].filter((s) => s.getField());
    },

    _evaluate(changedField) {
      return RestrictionEngine.evaluate(
        this.getFields() || [], this.getRestrictions() || [], this.getValues(), changedField);
    },

    _onUserChange(source) {
      const changedField = source.getField();
      const { cleared, options } = this._evaluate(changedField);
      this._getSelects()
        .filter((s) => cleared.includes(s.getField()))
        .forEach((s) => s.setSelectedKey(""));
      this._applyOptions(options, source);
      if (cleared.length) {
        this.fireValuesCleared({ changedField, clearedFields: cleared });
      }
    },

    _applyOptions(options, except) {
      const fields = new Map((this.getFields() || []).map((f) => [f.name, f]));
      this._getSelects().forEach((select) => {
        const field = fields.get(select.getField());
        if (field && select !== except) {
          select._setOptions(options[field.name], field.codes || []);
        }
      });
    },

    // Bindings update one property at a time, so wait until all of them are done.
    _scheduleRefresh() {
      if (!this._refreshPending) {
        this._refreshPending = true;
        Promise.resolve().then(() => {
          this._refreshPending = false;
          if (!this.isDestroyed()) {
            this.refresh();
          }
        });
      }
    }
  });

  RestrictionManager._register = (managerId, select) => {
    if (!selects.has(managerId)) {
      selects.set(managerId, new Set());
    }
    selects.get(managerId).add(select);
    managers.get(managerId)?._scheduleRefresh();
  };

  RestrictionManager._unregister = (managerId, select) => {
    const registered = selects.get(managerId);
    if (registered?.delete(select) && !registered.size) {
      selects.delete(managerId);
    }
    managers.get(managerId)?._scheduleRefresh();
  };

  RestrictionManager._get = (managerId) => managers.get(managerId);

  return RestrictionManager;
});
