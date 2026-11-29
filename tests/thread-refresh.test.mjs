import assert from "node:assert/strict";
import test from "node:test";
import { watchThreadRefresh } from "../src/app/messages/watch-thread-refresh.ts";

test("an open thread checks every five seconds only while visible and online", t => {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const network = { onLine: true };
  const tab = Object.assign(new EventTarget(), {
    setInterval: (...args) => setInterval(...args),
    clearInterval: timer => clearInterval(timer),
  });
  const globals = { document: page, navigator: network, window: tab };
  for (const [name, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => prior ? Object.defineProperty(globalThis, name, prior) : Reflect.deleteProperty(globalThis, name));
  }
  t.mock.timers.enable({ apis: ["setInterval"] });
  let refreshes = 0;
  const stop = watchThreadRefresh(() => { refreshes++; });

  t.mock.timers.tick(4_999);
  assert.equal(refreshes, 0);
  t.mock.timers.tick(1);
  assert.equal(refreshes, 1);

  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  t.mock.timers.tick(10_000);
  assert.equal(refreshes, 1);

  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(refreshes, 2);

  network.onLine = false;
  t.mock.timers.tick(10_000);
  assert.equal(refreshes, 2);
  network.onLine = true;
  tab.dispatchEvent(new Event("online"));
  assert.equal(refreshes, 3);

  stop();
  page.dispatchEvent(new Event("visibilitychange"));
  tab.dispatchEvent(new Event("online"));
  t.mock.timers.tick(10_000);
  assert.equal(refreshes, 3);
});
