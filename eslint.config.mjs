import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.name='fetch']:not([arguments.0.value=/^\\u002Fapi\\u002F/]):not([arguments.0.quasis.0.value.raw=/^\\u002Fapi\\u002F/])",
          message: "The app makes no external network calls at runtime. Fetch a literal /api/... path, or import the data via scripts/fetch-data.ts.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/store.ts", "src/**/*.test.ts"],
    rules: {
      "no-restricted-globals": ["error", { name: "localStorage", message: "Use useStore/readStore/writeStore from @/lib/store with a parser that survives corrupt data." }],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "localStorage", message: "Use useStore/readStore/writeStore from @/lib/store with a parser that survives corrupt data." },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "scaffold-tmp/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
