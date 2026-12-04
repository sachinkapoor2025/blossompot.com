import assert from "node:assert/strict";
import { test } from "node:test";
import { singleFlight } from "./single-flight";

test("concurrent callers share one execution and a later call runs again", async () => {
  const flights = new Map<string, Promise<number>>();
  let runs = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  const work = () => {
    runs += 1;
    return gate.then(() => runs);
  };

  const first = singleFlight(flights, "US|92612", work);
  const second = singleFlight(flights, "US|92612", work);
  assert.equal(runs, 1);
  release();
  assert.deepEqual(await Promise.all([first, second]), [1, 1]);
  assert.equal(flights.size, 0);

  const third = await singleFlight(flights, "US|92612", async () => {
    runs += 1;
    return runs;
  });
  assert.equal(third, 2);

  const other = await singleFlight(flights, "GB", async () => 9);
  assert.equal(other, 9);
  assert.equal(runs, 2);
});
