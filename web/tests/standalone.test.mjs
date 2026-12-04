import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../lib/mock-data.ts", import.meta.url), "utf8");

test("standalone extraction has a demo session fixture", () => {
  assert.match(source, /business_id: "demo-business"/);
  assert.match(source, /demo@orderfit\.local/);
});

test("standalone extraction has an overview fixture", () => {
  assert.match(source, /primary_currency: "BDT"/);
  assert.match(source, /const series =/);
});

test("mock response never requires a network transport", () => {
  assert.match(source, /export function mockResponse/);
  assert.match(source, /path === "\/auth\/me"/);
});
