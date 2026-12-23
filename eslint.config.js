import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules", "coverage", "data"] },
  js.configs.recommended,
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "no-console": "error",
      // O Fastify espera handlers async mesmo quando a resposta é síncrona.
      "@typescript-eslint/require-await": "off",
    },
  },
  {
    files: ["src/web/**/*.js"],
    languageOptions: {
      globals: {
        document: "readonly",
        fetch: "readonly",
        TextDecoder: "readonly",
        URLSearchParams: "readonly",
        location: "readonly",
        window: "readonly",
      },
    },
  },
);
