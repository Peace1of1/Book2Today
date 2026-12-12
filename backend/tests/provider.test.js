const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");

const {
  createProviderRouter,
} = require("../src/routes/providerRoutes");

const endpoint = "/api/providers/profile";

function setup() {
  const profiles = new Map();

  const ProfileModel = {
    async findOne({ userId }) {
      return profiles.get(userId) || null;
    },

    async create(data) {
      if (profiles.has(data.userId)) {
        const error = new Error("Duplicate profile");
        error.code = 11000;
        throw error;
      }

      const profile = structuredClone(data);
      profiles.set(data.userId, profile);

      return profile;
    },

    async findOneAndUpdate({ userId }, { $set }) {
      const profile = profiles.get(userId);

      if (!profile) return null;

      for (const [key, value] of Object.entries($set)) {
        if (key.startsWith("contactInformation.")) {
          const field = key.split(".")[1];

          profile.contactInformation ||= {};
          profile.contactInformation[field] = value;
        } else {
          profile[key] = value;
        }
      }

      return profile;
    },
  };

  function authenticateFn(req, res, next) {
    const accounts = {
      "Bearer provider-a": {
        _id: "provider-a",
        role: "provider",
      },
      "Bearer provider-b": {
        _id: "provider-b",
        role: "provider",
      },
      "Bearer customer-a": {
        _id: "customer-a",
        role: "customer",
      },
    };

    const user = accounts[req.headers.authorization];

    if (!user) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    req.user = user;
    next();
  }

  const app = express();

  app.use(express.json());

  app.use(
    "/api/providers",
    createProviderRouter({
      ProfileModel,
      authenticateFn,
    })
  );

  return { app, profiles };
}

function validProfile(overrides = {}) {
  return {
    businessName: "Miami Home Services",
    description: "Professional maintenance.",
    location: "Miami, FL",
    contactInformation: {
      email: "contact@example.com",
      phone: "+1 305 555 0100",
    },
    ...overrides,
  };
}

describe("Provider Profile API", () => {
  it("rejects unauthenticated requests", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .send(validProfile())
      .expect(401);
  });

  it("rejects customer accounts", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer customer-a")
      .send(validProfile())
      .expect(403);
  });

  it("creates a provider profile", async () => {
    const { app } = setup();

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(201);

    assert.equal(
      response.body.profile.userId,
      "provider-a"
    );
  });

  it("rejects duplicate provider profiles", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(201);

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(409);
  });

  it("rejects invalid business names", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile({ businessName: 123 }))
      .expect(400);
  });

  it("rejects invalid contact information", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile({
        contactInformation: {
          email: "invalid-email",
        },
      }))
      .expect(400);
  });

  it("retrieves the authenticated provider profile", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(201);

    const response = await request(app)
      .get(endpoint)
      .set("Authorization", "Bearer provider-a")
      .expect(200);

    assert.equal(
      response.body.profile.userId,
      "provider-a"
    );
  });

  it("returns 404 when a profile does not exist", async () => {
    const { app } = setup();

    await request(app)
      .get(endpoint)
      .set("Authorization", "Bearer provider-a")
      .expect(404);
  });

  it("ignores client-supplied ownership IDs", async () => {
    const { app } = setup();

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile({ userId: "provider-b" }))
      .expect(201);

    assert.equal(
      response.body.profile.userId,
      "provider-a"
    );
  });

  it("prevents providers from updating another profile", async () => {
    const { app, profiles } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(201);

    await request(app)
      .patch(endpoint)
      .set("Authorization", "Bearer provider-b")
      .send({
        userId: "provider-a",
        businessName: "Unauthorized change",
      })
      .expect(404);

    assert.equal(
      profiles.get("provider-a").businessName,
      "Miami Home Services"
    );
  });

  it("preserves phone when updating contact email", async () => {
    const { app } = setup();

    await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send(validProfile())
      .expect(201);

    const response = await request(app)
      .patch(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send({
        contactInformation: {
          email: "NEW@example.com",
        },
      })
      .expect(200);

    assert.equal(
      response.body.profile.contactInformation.email,
      "new@example.com"
    );

    assert.equal(
      response.body.profile.contactInformation.phone,
      "+1 305 555 0100"
    );
  });

  it("rejects empty profile updates", async () => {
    const { app } = setup();

    await request(app)
      .patch(endpoint)
      .set("Authorization", "Bearer provider-a")
      .send({})
      .expect(400);
  });
});
