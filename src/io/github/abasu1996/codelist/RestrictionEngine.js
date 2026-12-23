sap.ui.define([], () => {
  "use strict";

  /**
   * Pure restriction logic without any UI5 dependency.
   *
   * field:       { name, label, codes: [{ code, text }] }
   * restriction: { target, control, allowed: { <controlCode>: [<targetCode>, ...] } }
   *
   * - Several restrictions on one target are combined with AND.
   * - An empty control field restricts nothing.
   * - A control code missing from `allowed` restricts nothing.
   * - A control code mapped to [] allows no values.
   * - A field without codes counts as "not loaded yet" and is never judged.
   */
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);

  const RestrictionEngine = {
    getAllowedCodes(field, restrictions, values) {
      return restrictions
        .filter((r) => r.target === field.name)
        .reduce((codes, r) => {
          const controlCode = values[r.control];
          if (!controlCode || !has(r.allowed, controlCode)) {
            return codes;
          }
          return codes.filter((c) => r.allowed[controlCode].includes(c.code));
        }, field.codes || []);
    },

    /** Names of all fields that `name` restricts, directly or through other fields. */
    getDependents(restrictions, name) {
      const found = new Set();
      const stack = [name];
      while (stack.length) {
        const current = stack.pop();
        for (const { control, target } of restrictions) {
          if (control === current && !found.has(target)) {
            found.add(target);
            stack.push(target);
          }
        }
      }
      return found;
    },

    /**
     * Calculates the allowed codes per field.
     *
     * With `changedField`, values that became invalid in its dependents are cleared,
     * including follow-up effects. Without it nothing is cleared, only reported.
     *
     * Returns { values, options, cleared, invalid }; the input is not modified.
     */
    evaluate(fields, restrictions, inputValues, changedField) {
      const values = { ...inputValues };
      const clearable = changedField ? this.getDependents(restrictions, changedField) : new Set();
      clearable.delete(changedField);
      const cleared = [];
      let options;
      let invalid;
      let changed;

      do {
        changed = false;
        options = {};
        invalid = [];
        for (const field of fields) {
          const { name } = field;
          options[name] = this.getAllowedCodes(field, restrictions, values);
          const loaded = !!(field.codes && field.codes.length);
          if (!loaded || !values[name] || options[name].some((c) => c.code === values[name])) {
            continue;
          }
          if (clearable.has(name)) {
            values[name] = "";
            cleared.push(name);
            changed = true;
          } else {
            invalid.push(name);
          }
        }
      } while (changed);

      return { values, options, cleared, invalid };
    },

    /** True if "control restricts target" would close a loop (A > B > A). */
    createsCycle(restrictions, target, control) {
      return target === control || this.getDependents(restrictions, target).has(control);
    }
  };

  return RestrictionEngine;
});
