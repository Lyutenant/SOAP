import { setImmediate } from "node:timers/promises";
import { afterEach } from "vitest";

// Whole races run without a pause. If a file goes on like that for a minute, as
// on a slow CI machine, Vitest can't read its own messages and reports an error
// although every test passed. This lets it read them after each test. After the
// first test of a file, the first pause ends before it has read anything.
afterEach(async () => {
  await setImmediate();
  await setImmediate();
});
