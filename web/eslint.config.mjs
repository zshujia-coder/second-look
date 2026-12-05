import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Vendored registry components (shadcn, Magic UI, React Bits), kept as published so they
  // can be diffed against upstream. The React Compiler rules flag patterns in their code
  // that are safe here (refs read in render, Math.random in effects).
  {
    files: ["src/components/ui/**", "src/components/bits/**"],
    rules: {
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "prefer-const": "off",
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "tests/screens/**"]),
]);

export default eslintConfig;
