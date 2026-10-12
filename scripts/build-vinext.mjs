import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const vinextCli = path.join(projectRoot, "node_modules", "vinext", "dist", "cli.js");
const result = spawnSync(process.execPath, [vinextCli, "build"], {
  cwd: projectRoot,
  stdio: "inherit",
});

if (result.error) {
  console.error("Vinext build failed:", result.error);
  process.exitCode = 1;
} else {
  process.exitCode = typeof result.status === "number" ? result.status : 1;
}
