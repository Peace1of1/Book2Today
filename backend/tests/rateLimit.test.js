const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");

test("global API rate limit and health exemption", async () => {
  const client = request(app);

  const first = await client.get("/api/nonexistent");

  assert.equal(first.status, 404);
  assert.match(first.headers["ratelimit-policy"], /q=500/);

  for (let i = 1; i < 500; i++) {
    const response = await client.get("/api/nonexistent");
    assert.equal(response.status, 404);
  }

  const blocked = await client.get("/api/nonexistent");

  assert.equal(blocked.status, 429);
  assert.match(blocked.headers["content-type"], /application\/json/);
  assert.equal(
    blocked.body.message,
    "Too many requests. Please try again later."
  );
  assert.ok(Number(blocked.headers["retry-after"]) > 0);

  const health = await client.get("/api/health");

  assert.ok([200, 503].includes(health.status));
  assert.notEqual(health.status, 429);
  assert.equal(health.headers["ratelimit"], undefined);
});
