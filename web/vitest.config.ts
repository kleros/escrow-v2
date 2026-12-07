import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.js";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // The component library ships CSS imports that Node cannot load unless Vite transforms the package.
      server: { deps: { inline: [/@kleros\/ui-components-library/] } },
    },
  })
);
