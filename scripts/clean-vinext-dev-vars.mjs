import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const devVars = path.join(projectRoot, "dist", "server", ".dev.vars");
await rm(devVars, { force: true });
console.log("Removed dist/server/.dev.vars");
