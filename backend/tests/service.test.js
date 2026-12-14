const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const {
  createServiceRouter,
} = require("../src/routes/serviceRoutes");

const providerA = new mongoose.Types.ObjectId().toString();
const providerB = new mongoose.Types.ObjectId().toString();

const services = new Map();

const validService = {
  title: "Home Maintenance",
  category: "home-services",
  description: "Professional residential maintenance.",
  price: 4999,
  durationMinutes: 60,
};

function matches(service, filter) {
  return Object.entries(filter).every(
    ([key, value]) => service[key] === value
  );
}

const ServiceModel = {
  async create(data) {
    const service = {
      _id: new mongoose.Types.ObjectId().toString(),
      isActive: true,
      ...data,
    };

    services.set(service._id, service);
    return service;
  },

  find(filter) {
    let results = [...services.values()].filter(
      (service) => matches(service, filter)
    );

    return {
      sort() {
        return this;
      },
      skip(count) {
        results = results.slice(count);
        return this;
      },
      limit(count) {
        return Promise.resolve(results.slice(0, count));
      },
      then(resolve, reject) {
        return Promise.resolve(results).then(resolve, reject);
      },
    };
  },

  async findOne(filter) {
    return [...services.values()].find(
      (service) => matches(service, filter)
    ) || null;
  },

  async findOneAndUpdate(filter, update) {
    const service = await this.findOne(filter);

    if (!service) return null;

    Object.assign(service, update.$set);
    return service;
  },
};

const ProfileModel = {
  async findOne({ userId }) {
    return userId === providerA ? { userId } : null;
  },
};

function authenticateFn(req, res, next) {
  const accounts = {
    "Bearer provider-a": {
      _id: providerA,
      role: "provider",
    },
    "Bearer provider-b": {
      _id: providerB,
      role: "provider",
    },
    "Bearer customer": {
      _id: "customer",
      role: "customer",
    },
  };

  req.user = accounts[req.headers.authorization];

  if (!req.user) {
    return res.status(401).json({
      message: "Authentication required.",
    });
  }

  next();
}

const app = express();

app.use(express.json());

app.use("/api/services", createServiceRouter({
  ServiceModel,
  ProfileModel,
  authenticateFn,
}));

function createListing(data = {}) {
  return request(app)
    .post("/api/services")
    .set("Authorization", "Bearer provider-a")
    .send({ ...validService, ...data });
}

describe("Service API", () => {
  beforeEach(() => services.clear());

  it("allows providers to publish services", async () => {
    const response = await createListing();

    assert.equal(response.status, 201);
    assert.equal(response.body.service.providerId, providerA);
  });

  it("rejects unauthenticated service creation", async () => {
    const response = await request(app)
      .post("/api/services")
      .send(validService);

    assert.equal(response.status, 401);
  });

  it("prevents customers from publishing services", async () => {
    const response = await request(app)
      .post("/api/services")
      .set("Authorization", "Bearer customer")
      .send(validService);

    assert.equal(response.status, 403);
  });

  it("requires a provider profile", async () => {
    const response = await request(app)
      .post("/api/services")
      .set("Authorization", "Bearer provider-b")
      .send(validService);

    assert.equal(response.status, 400);
  });

  it("rejects invalid service prices", async () => {
    const response = await createListing({ price: -100 });

    assert.equal(response.status, 400);
  });

  it("ignores client-supplied ownership", async () => {
    const response = await createListing({
      providerId: providerB,
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.service.providerId, providerA);
  });

  it("publicly lists only active services", async () => {
    await createListing();
    await createListing({ isActive: false });

    const response = await request(app).get("/api/services");

    assert.equal(response.status, 200);
    assert.equal(response.body.services.length, 1);
    assert.equal(response.body.services[0].isActive, true);
  });

  it("returns public service details", async () => {
    const created = await createListing();
    const id = created.body.service._id;

    const response = await request(app)
      .get("/api/services/" + id);

    assert.equal(response.status, 200);
    assert.equal(response.body.service._id, id);
  });

  it("allows owners to update their services", async () => {
    const created = await createListing();
    const id = created.body.service._id;

    const response = await request(app)
      .patch("/api/services/" + id)
      .set("Authorization", "Bearer provider-a")
      .send({ price: 5999 });

    assert.equal(response.status, 200);
    assert.equal(response.body.service.price, 5999);
  });

  it("prevents cross-provider modifications", async () => {
    const created = await createListing();
    const id = created.body.service._id;

    const response = await request(app)
      .patch("/api/services/" + id)
      .set("Authorization", "Bearer provider-b")
      .send({ price: 1 });

    assert.equal(response.status, 404);
    assert.equal(services.get(id).price, 4999);
  });

  it("hides deactivated services from the public", async () => {
    const created = await createListing();
    const id = created.body.service._id;

    const updated = await request(app)
      .patch("/api/services/" + id)
      .set("Authorization", "Bearer provider-a")
      .send({ isActive: false });

    assert.equal(updated.status, 200);

    const response = await request(app)
      .get("/api/services/" + id);

    assert.equal(response.status, 404);
  });

  it("returns only the provider's own listings", async () => {
    await createListing({ isActive: false });

    await ServiceModel.create({
      ...validService,
      providerId: providerB,
    });

    const response = await request(app)
      .get("/api/services/mine")
      .set("Authorization", "Bearer provider-a");

    assert.equal(response.status, 200);
    assert.equal(response.body.services.length, 1);
    assert.equal(response.body.services[0].providerId, providerA);
    assert.equal(response.body.services[0].isActive, false);
  });
});
