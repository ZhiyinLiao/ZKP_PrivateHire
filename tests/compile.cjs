// Limit WASI to the project directory. The CLI opens all ancestor directories
// and can hang on exit when the checkout is under /private/tmp on macOS.
const fs = require("node:fs");
const { CircomRunner, bindings } = require("circom2");

const compiler = new CircomRunner({
  args: [process.argv[3], "--r1cs", "--wasm", "--sym", "--inspect", "-o", process.argv[2]],
  bindings: { ...bindings, fs },
});
compiler.execute(fs.readFileSync(require.resolve("circom2/circom.wasm"))).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
