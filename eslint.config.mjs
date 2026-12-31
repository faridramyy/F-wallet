import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

// The backend and the shared rules. The frontend has its own file, with the
// React rules.
export default defineConfig([
  {
    files: ["backend/**/*.js", "shared/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
]);
