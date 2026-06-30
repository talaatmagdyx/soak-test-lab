import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/soak-test-lab/",
  plugins: [react()],
});
