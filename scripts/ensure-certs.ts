import { samples } from "../server/samples.js";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
if (!existsSync("build/multi/manifest.json"))
  execFileSync("npm", ["run", "build:certs"], { stdio: "inherit" });

samples();
