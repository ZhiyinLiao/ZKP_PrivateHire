// Preserve the Stage 0 entry point.
process.argv[3] = "circuits/Smoke.circom";
require("./compile.cjs");
