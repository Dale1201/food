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
            "CallExpression:matches([callee.name='fetch'], [callee.property.name='fetch']):not([arguments.0.value='/food.db'])",
          message: "The app makes no external network calls at runtime. Query the bundled database through useDb, or add data via scripts/fetch-data.ts.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/store.ts", "src/**/*.test.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          globals: [{ name: "localStorage", message: "Use useStore/readStore/writeStore from @/lib/store with a parser that survives corrupt data." }],
          checkGlobalObject: true,
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "android/**",
    "next-env.d.ts",
    "scaffold-tmp/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
