sap.ui.define([
  "sap/m/Select",
  "sap/m/SelectRenderer",
  "sap/ui/core/Item",
  "./RestrictionManager",
  "./library"
], (Select, SelectRenderer, Item, RestrictionManager) => {
  "use strict";

  /**
   * sap.m.Select whose items come from a RestrictionManager.
   * Do not add items yourself; bind only `selectedKey`.
   */
  return Select.extend("io.github.abasu1996.codelist.RestrictedSelect", {
    metadata: {
      library: "io.github.abasu1996.codelist",
      properties: {
        /** Name of the field in the manager's `fields` */
        field: { type: "string", defaultValue: "" },
        /** Adds an empty first item so that users can clear the value */
        showEmptyItem: { type: "boolean", defaultValue: true }
      },
      associations: {
        manager: { type: "io.github.abasu1996.codelist.RestrictionManager", multiple: false }
      }
    },

    renderer: SelectRenderer,

    init() {
      Select.prototype.init.apply(this, arguments);
      this.setForceSelection(false);
    },

    exit() {
      RestrictionManager._unregister(this.getManager(), this);
      Select.prototype.exit.apply(this, arguments);
    },

    setManager(manager) {
      RestrictionManager._unregister(this.getManager(), this);
      this.setAssociation("manager", manager, true);
      if (this.getManager()) {
        RestrictionManager._register(this.getManager(), this);
      }
      return this;
    },

    setField(field) {
      this.setProperty("field", field, true);
      this._scheduleRefresh();
      return this;
    },

    setShowEmptyItem(show) {
      this.setProperty("showEmptyItem", show, true);
      this._scheduleRefresh();
      return this;
    },

    setSelectedKey(key) {
      Select.prototype.setSelectedKey.call(this, key);
      this._scheduleRefresh();
      return this;
    },

    // Called by sap.m.Select for user changes only. Dependent dropdowns are updated
    // first, so that the app's change handler already sees consistent values.
    fireChange(parameters) {
      RestrictionManager._get(this.getManager())?._onUserChange(this);
      const result = Select.prototype.fireChange.call(this, parameters);
      this._scheduleRefresh();
      return result;
    },

    _scheduleRefresh() {
      RestrictionManager._get(this.getManager())?._scheduleRefresh();
    },

    _setOptions(allowed, allCodes) {
      const key = this.getSelectedKey();
      const items = allowed.map(({ code, text }) => ({ code, text }));

      // Keep showing a stored value that the rules no longer allow, instead of hiding it
      if (key && !items.some((i) => i.code === key)) {
        const known = allCodes.find((c) => c.code === key);
        items.push({ code: key, text: known ? known.text : key });
      }
      if (this.getShowEmptyItem()) {
        items.unshift({ code: "", text: "" });
      }

      const signature = JSON.stringify(items);
      if (signature === this._itemsSignature) {
        return;
      }
      this._itemsSignature = signature;
      this.destroyItems();
      items.forEach(({ code, text }) => this.addItem(new Item({ key: code, text })));
      Select.prototype.setSelectedKey.call(this, key);
    }
  });
});
