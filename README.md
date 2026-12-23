# UI5 Code List Restriction

A UI5 library that restricts the values of one dropdown by the selection in other dropdowns. The rules are data, not code, and the library includes a screen to maintain them.

![Form with restricted dropdowns](docs/form.png)

- One dropdown can be restricted by several others. A value must then be allowed by all of them.
- Restrictions can be chained: Country restricts Supplier Type, which restricts Payment Terms.
- When a user's change makes a dependent value invalid, it is cleared and your app is notified.
- Loading a record never clears its data. Values that are no longer allowed stay visible and are reported.
- Works with OpenUI5 and SAPUI5, version 1.120 or later.

## Install

```bash
npm install @animb1996/ui5-code-list-restriction
```

Add the library to your app's `manifest.json`:

```json
"sap.ui5": {
  "dependencies": {
    "libs": {
      "io.github.abasu1996.codelist": {}
    }
  }
}
```

The UI5 CLI finds the library through your `package.json`; `ui5.yaml` needs no entry.

## Use

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:cl="io.github.abasu1996.codelist">
  <mvc:dependents>
    <cl:RestrictionManager id="rules" fields="{cl>/fields}" restrictions="{cl>/restrictions}"
                           valuesCleared=".onValuesCleared" />
  </mvc:dependents>

  <cl:RestrictedSelect manager="rules" field="country" selectedKey="{Country}" />
  <cl:RestrictedSelect manager="rules" field="supplier" selectedKey="{SupplierType}" />
</mvc:View>
```

`cl` is a JSON model with this content:

```js
{
  fields: [
    { name: "country", label: "Country", codes: [{ code: "IN", text: "India" }, { code: "DE", text: "Germany" }] },
    { name: "supplier", label: "Supplier Type", codes: [{ code: "LOC", text: "Local" }, { code: "GLB", text: "Global" }] }
  ],
  restrictions: [
    { target: "supplier", control: "country", allowed: { DE: ["GLB"] } }
  ]
}
```

| In `allowed`, the control value is | Result |
|---|---|
| Missing | No restriction |
| Mapped to codes | Only these codes are offered |
| Mapped to `[]` | Nothing is offered |

An empty controlling dropdown restricts nothing. Codes must be strings.

## Maintain the rules

![Maintenance screen](docs/editor.png)

```xml
<cl:RestrictionEditor fields="{cl>/fields}" restrictions="{cl>/restrictions}" change=".onRulesChange" />
```

The editor updates `restrictions` through the two-way binding. Saving is up to your app. It rejects duplicates and loops (A restricts B, B restricts A).

## API

### RestrictionManager

Use one manager per form.

| Member | Description |
|---|---|
| `fields`, `restrictions` | Code lists and rules, as shown above |
| `valuesCleared` event | Parameters `changedField` and `clearedFields` |
| `getInvalidFields()` | Names of fields whose value is not allowed. Call it before saving |
| `getValues()` | Current values by field name |
| `refresh()` | Recalculates after you changed an array in place. Not needed if you set a new array |

### RestrictedSelect

Extends `sap.m.Select` and creates its own items.

| Property | Description |
|---|---|
| `manager` | ID of the `RestrictionManager` |
| `field` | Name of the field in `fields` |
| `showEmptyItem` | Adds an empty item so that users can clear the value. Default `true` |

### RestrictionEditor

| Member | Description |
|---|---|
| `fields`, `restrictions` | Same format as in the manager |
| `change` event | Parameter `restrictions` with the new rules |

## Deploy

The library is not part of SAP's UI5 delivery, so your app has to bring it along:

```bash
ui5 build --include-dependency io.github.abasu1996.codelist
```

If the app runs in the SAP Fiori launchpad, also tell UI5 where to find it, in `manifest.json`:

```json
"sap.ui5": {
  "resourceRoots": {
    "io.github.abasu1996.codelist": "./resources/io/github/abasu1996/codelist"
  }
}
```

Alternatively, deploy the library once to your system and share it between apps.

## Limits

- Filtering in the UI can be bypassed. **Check the rules in your backend as well.**
- Each rule looks at one controlling dropdown. A rule for an exact combination of two values is not supported.
- `RestrictedSelect` is not meant for table rows, because a manager knows one value per field.

## Develop

```bash
npm install
npm start             # demo app
npm test              # logic tests in Node.js
npm run test:browser  # control tests (QUnit) in the browser
```

## License

[Apache-2.0](LICENSE)
