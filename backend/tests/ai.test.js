const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");

const {
  createAIController,
} = require("../src/controllers/aiController");

const {
  createAIRouter,
} = require("../src/routes/aiRoutes");

const services = [
  {
    _id: "507f1f77bcf86cd799439011",
    title: "Residential Cleaning",
    category: "home-services",
    description: "Apartment cleaning service.",
    price: 7500,
    durationMinutes: 60,
    isActive: true,
  },
  {
    _id: "507f1f77bcf86cd799439012",
    title: "Dog Walking",
    category: "pet-care",
    description: "Professional dog walking.",
    price: 2500,
    durationMinutes: 30,
    isActive: true,
  },
];

function setup({
  catalog = services,
  currentCatalog = catalog,
  recommend = async () => [services[0]._id],
  authenticated = true,
  role = "customer",
} = {}) {

  const ServiceModel = {
    find(filter) {
      assert.equal(filter.isActive, true);

      const results = filter._id
        ? currentCatalog.filter(service =>
            service.isActive &&
            filter._id.$in.includes(service._id))
        : catalog.filter(service => service.isActive);

      return {
        select() { return this; },
        sort() { return this; },
        limit() { return this; },
        async lean() { return results; },
      };
    },
  };

  const controller = createAIController({
    ServiceModel,
    recommend,
  });

  const app = express();

  app.use(express.json());

  app.use("/api/ai", createAIRouter({
    controller,

    authenticateMiddleware(req, res, next) {
      if (!authenticated) {
        return res.status(401).json({
          message: "Authentication required.",
        });
      }

      req.user = {
        _id: "test-customer",
        role,
      };

      next();
    },

    customerMiddleware(req, res, next) {
      if (req.user.role !== "customer") {
        return res.status(403).json({
          message: "Access denied.",
        });
      }

      next();
    },
  }));

  return request(app);
}

function send(client, query = "Clean my apartment") {
  return client
    .post("/api/ai/recommendations")
    .send({ query });
}

test("returns actual marketplace service information", async () => {
  const response = await send(setup());

  assert.equal(response.status, 200);
  assert.equal(response.body.recommendations.length, 1);
  assert.equal(response.body.recommendations[0].price, 7500);
  assert.equal(
    response.body.recommendations[0].title,
    "Residential Cleaning"
  );
});

test("rejects empty customer queries", async () => {
  const response = await send(setup(), " ");

  assert.equal(response.status, 400);
});

test("rejects oversized customer queries", async () => {
  const response = await send(setup(), "a".repeat(501));

  assert.equal(response.status, 400);
});

test("rejects non-string queries", async () => {
  const response = await send(setup(), { invalid: true });

  assert.equal(response.status, 400);
});

test("requires authentication", async () => {
  const response = await send(
    setup({ authenticated: false })
  );

  assert.equal(response.status, 401);
});

test("rejects provider accounts", async () => {
  const response = await send(
    setup({ role: "provider" })
  );

  assert.equal(response.status, 403);
});

test("removes fabricated and duplicate service IDs", async () => {
  const response = await send(setup({
    recommend: async () => [
      "fabricated-service-id",
      services[0]._id,
      services[0]._id,
    ],
  }));

  assert.equal(response.status, 200);
  assert.equal(response.body.recommendations.length, 1);
  assert.equal(
    response.body.recommendations[0]._id,
    services[0]._id
  );
});

test("preserves AI recommendation ranking", async () => {
  const response = await send(setup({
    recommend: async () => [
      services[1]._id,
      services[0]._id,
    ],
  }));

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body.recommendations.map(service => service._id),
    [services[1]._id, services[0]._id]
  );
});

test("does not call AI when the marketplace is empty", async () => {
  let called = false;

  const response = await send(setup({
    catalog: [],
    recommend: async () => {
      called = true;
      return [];
    },
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.recommendations, []);
  assert.equal(called, false);
});

test("handles no matching recommendations", async () => {
  const response = await send(setup({
    recommend: async () => [],
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.recommendations, []);
});

test("handles AI provider failure gracefully", async () => {
  const response = await send(setup({
    recommend: async () => {
      throw new Error("Simulated provider failure");
    },
  }));

  assert.equal(response.status, 503);
  assert.match(response.body.message, /temporarily unavailable/);
});

test("rejects malformed AI responses", async () => {
  const response = await send(setup({
    recommend: async () => ({ invalid: true }),
  }));

  assert.equal(response.status, 503);
});

test("excludes services deactivated during AI inference", async () => {
  const response = await send(setup({
    currentCatalog: [],
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.recommendations, []);
});

test("enforces the five-recommendation maximum", async () => {
  const catalog = Array.from({ length: 7 }, (_, index) => ({
    ...services[0],
    _id: String(index + 1).padStart(24, "0"),
  }));

  const response = await send(setup({
    catalog,
    recommend: async () => catalog.map(service => service._id),
  }));

  assert.equal(response.status, 200);
  assert.equal(response.body.recommendations.length, 5);
});

test("enforces the AI-specific request limit", async () => {
  const client = setup();

  for (let index = 0; index < 10; index++) {
    const response = await send(client);
    assert.equal(response.status, 200);
  }

  const blocked = await send(client);

  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers["retry-after"]) > 0);
});
