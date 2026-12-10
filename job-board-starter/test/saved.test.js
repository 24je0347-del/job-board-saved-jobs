import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";
import { createSavedStore } from "../lib/saved.js";

let dir, file, server, base;

async function start() {
  server = createApp({ saved: createSavedStore(file) });
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
}
const stop = () => new Promise((r) => server.close(r));
const call = (path, method = "GET", body) =>
  fetch(base + path, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "saved-"));
  file = join(dir, "saved.json");
  await start();
});
afterEach(async () => {
  await stop();
  await rm(dir, { recursive: true, force: true });
});

test("saved list starts empty, even before the file exists", async () => {
  const res = await call("/api/saved");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test("saving a job returns it and lists it", async () => {
  const res = await call("/api/saved", "POST", { jobId: "j2" });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).company, "Kite Learning");
  const list = await (await call("/api/saved")).json();
  assert.deepEqual(list.map((j) => j.id), ["j2"]);
});

test("saving the same job twice keeps one copy", async () => {
  assert.equal((await call("/api/saved", "POST", { jobId: "j1" })).status, 201);
  assert.equal((await call("/api/saved", "POST", { jobId: "j1" })).status, 200);
  const list = await (await call("/api/saved")).json();
  assert.deepEqual(list.map((j) => j.id), ["j1"]);
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), ["j1"]);
});

test("many saves at once do not lose any", async () => {
  await Promise.all(["j1", "j2", "j3", "j4"].map((jobId) => call("/api/saved", "POST", { jobId })));
  const ids = (await (await call("/api/saved")).json()).map((j) => j.id).sort();
  assert.deepEqual(ids, ["j1", "j2", "j3", "j4"]);
});

test("an unknown job id gets a 404 with a clear message and saves nothing", async () => {
  const res = await call("/api/saved", "POST", { jobId: "nope" });
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /No job with id "nope"/);
  assert.deepEqual(await (await call("/api/saved")).json(), []);
});

test("bad requests get a 400, not a crash", async () => {
  for (const body of ["not json", "{}", { jobId: 5 }, { jobId: "" }, "null"]) {
    const res = await call("/api/saved", "POST", body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok((await res.json()).error);
  }
  // The server is still up afterwards.
  assert.equal((await call("/api/saved")).status, 200);
});

test("removing a job takes it off the list", async () => {
  await call("/api/saved", "POST", { jobId: "j1" });
  await call("/api/saved", "POST", { jobId: "j2" });
  const res = await call("/api/saved/j1", "DELETE");
  assert.equal(res.status, 200);
  const list = await (await call("/api/saved")).json();
  assert.deepEqual(list.map((j) => j.id), ["j2"]);
});

test("removing a job that is not saved gets a 404", async () => {
  const res = await call("/api/saved/j7", "DELETE");
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /not in your saved list/);
  assert.equal((await call("/api/saved/%E0%A4%A", "DELETE")).status, 400);
});

test("saved jobs survive a restart of the server", async () => {
  await call("/api/saved", "POST", { jobId: "j3" });
  await stop();
  await start();
  const list = await (await call("/api/saved")).json();
  assert.deepEqual(list.map((j) => j.id), ["j3"]);
});

test("a saved id that has left jobs.json is skipped in the list", async () => {
  await writeFile(file, JSON.stringify(["gone", "j1"]));
  const list = await (await call("/api/saved")).json();
  assert.deepEqual(list.map((j) => j.id), ["j1"]);
});

test("existing endpoints still work", async () => {
  assert.equal((await call("/api/jobs")).status, 200);
  assert.equal((await call("/")).status, 200);
  assert.equal((await call("/nothing")).status, 404);
});
