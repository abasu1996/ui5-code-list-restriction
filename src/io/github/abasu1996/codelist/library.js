sap.ui.define(["sap/ui/core/Lib", "sap/m/library"], (Library) => {
  "use strict";

  return Library.init({
    apiVersion: 2,
    name: "io.github.abasu1996.codelist",
    version: "${version}",
    dependencies: ["sap.ui.core", "sap.m"],
    controls: [
      "io.github.abasu1996.codelist.RestrictedSelect",
      "io.github.abasu1996.codelist.RestrictionEditor"
    ],
    elements: ["io.github.abasu1996.codelist.RestrictionManager"],
    noLibraryCSS: true
  });
});
