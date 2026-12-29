import assert from "node:assert/strict";
import test from "node:test";
import { EpubProgressManager } from "../src/epub/EpubProgressManager";

test("only the focused book counts; fractional time survives blur, switch, hidden and resume", () => {
  let now = 0;
  const a = new EpubProgressManager(() => now);
  const b = new EpubProgressManager(() => now);
  a.reset(42);
  for (let i=0; i<10; i++) {
    a.setActive(true);
    now += 350;
    a.setActive(true);
    now += 150;
    assert.ok(a.setActive(false));
    assert.equal(a.setActive(false), false);
    now += 60000;
    b.setActive(true);
    now += 1200;
    b.setActive(false);
  }
  assert.equal(a.seconds,47);
  assert.equal(b.seconds,12);
  b.reset(3);
  assert.equal(b.seconds,3);
  assert.equal(b.active,false);
});
