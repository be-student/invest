// @ts-check
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import unicorn from "eslint-plugin-unicorn";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  // 과거 연구 아카이브(research/, scripts/)는 당시 결과를 재현하기 위한 원본이므로 린트 대상에서 제외한다.
  globalIgnores(["node_modules/", "research/", "scripts/", "sources/"]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  unicorn.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: "error",
      reportUnusedInlineConfigs: "error",
    },
    rules: {
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "no-implicit-coercion": "error",
      "no-param-reassign": "error",
      "prefer-const": "error",
      "no-var": "error",
      "object-shorthand": "error",
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/consistent-type-exports": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/strict-boolean-expressions": "error",
      "@typescript-eslint/no-shadow": "error",
      "@typescript-eslint/prefer-readonly": "error",
      "@typescript-eslint/no-magic-numbers": "off",
      // 금융 수식에서 흔한 약어(opt, fn 등)와 수학 변수명을 허용한다.
      "unicorn/prevent-abbreviations": "off",
      "unicorn/no-array-reduce": "off",
      // 한 줄 JSDoc(/** ... */)을 그대로 쓰기 위해 끈다.
      "unicorn/single-line-block-comment-style": "off",
    },
  },
  {
    files: ["**/*.test.ts"],
    rules: {
      // node:test의 test()는 Promise를 반환하지만 최상위에서 기다릴 필요가 없다.
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
  prettier,
);
