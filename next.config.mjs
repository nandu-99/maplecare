import { fileURLToPath } from "node:url";

const config = {
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
};

export default config;
