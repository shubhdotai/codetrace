import assert from "node:assert/strict";
import test from "node:test";

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);

const env = {
  ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
};

const context = {
  waitUntil() {},
  passThroughOnException() {},
};

test("renders the PyTrace game home", async () => {
  const response = await worker.fetch(new Request("http://localhost/"), env, context);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>PyTrace — Run Python in your head<\/title>/i);
  assert.match(html, /5-Minute Rush/);
  assert.match(html, /Survival/);
  assert.match(html, /Battle/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("serves 100 progressively grouped problems without answers", async () => {
  const response = await worker.fetch(new Request("http://localhost/api/problems"), env, context);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.problems.length, 100);
  assert.equal(payload.problems[0].division, 1);
  assert.equal(payload.problems[19].division, 1);
  assert.equal(payload.problems[20].division, 2);
  assert.equal(payload.problems[99].division, 5);
  assert.equal("answer" in payload.problems[0], false);
  assert.equal("explanation" in payload.problems[0], false);
});

test("checks answers on the server", async () => {
  const response = await worker.fetch(
    new Request("http://localhost/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problemId: "py-001", answer: "11" }),
    }),
    env,
    context,
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.correct, true);
  assert.equal(payload.answer, "11");
});
