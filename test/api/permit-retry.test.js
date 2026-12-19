import test from "node:test";
import assert from "node:assert/strict";
import { requestPermit } from "../../frontend/js/api.js";

test("El permiso espera la sincronización y limita los reintentos", async t => {
  const delay = t.mock.method(globalThis, "setTimeout", fn => fn());
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: { code: "CHAIN_STALE" } }, { status: 503 }));
  await assert.rejects(requestPermit("/review/id/approval-permit", { version: 1 }), { code: "CHAIN_STALE" });
  assert.equal(request.mock.callCount(), 3);
  assert.equal(delay.mock.callCount(), 2);
});

test("No repite solicitudes con resultado desconocido", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  await assert.rejects(requestPermit("/requests/id/acceptance-permit"), /offline/);
  assert.equal(request.mock.callCount(), 1);
});
