// ESLint for the interface (src/), the main process (electron/) and the build scripts.
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  env: { browser: true, node: true, es2022: true },
  plugins: ["react-refresh"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
  ],
  rules: {
    // Hot reload keeps a component's state only if its file exports nothing but components.
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
  },
  ignorePatterns: ["dist", "dist-electron", "release", ".eslintrc.cjs"],
};
