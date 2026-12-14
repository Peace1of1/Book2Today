const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Service = require("../src/models/Service");

function validService(overrides = {}) {
  return new Service({
    providerId: new mongoose.Types.ObjectId(),
    title: "Home Maintenance",
    category: "home-services",
    description: "Professional residential maintenance.",
    price: 4999,
    durationMinutes: 60,
    ...overrides,
  });
}

describe("Service Model", () => {
  it("accepts a valid service", () => {
    assert.equal(validService().validateSync(), undefined);
  });

  it("requires a provider ID", () => {
    const error = validService({
      providerId: undefined,
    }).validateSync();

    assert.ok(error.errors.providerId);
  });

  it("requires a title", () => {
    const error = validService({
      title: "",
    }).validateSync();

    assert.ok(error.errors.title);
  });

  it("rejects excessively long titles", () => {
    const error = validService({
      title: "a".repeat(101),
    }).validateSync();

    assert.ok(error.errors.title);
  });

  it("accepts all supported categories", () => {
    for (const category of [
      "home-services",
      "automotive",
      "education",
      "pet-care",
    ]) {
      assert.equal(
        validService({ category }).validateSync(),
        undefined
      );
    }
  });

  it("rejects unsupported categories", () => {
    const error = validService({
      category: "unsupported",
    }).validateSync();

    assert.ok(error.errors.category);
  });

  it("rejects short descriptions", () => {
    const error = validService({
      description: "Short",
    }).validateSync();

    assert.ok(error.errors.description);
  });

  it("rejects negative prices", () => {
    const error = validService({
      price: -100,
    }).validateSync();

    assert.ok(error.errors.price);
  });

  it("rejects fractional cent prices", () => {
    const error = validService({
      price: 49.99,
    }).validateSync();

    assert.ok(error.errors.price);
  });

  it("allows free services", () => {
    assert.equal(
      validService({ price: 0 }).validateSync(),
      undefined
    );
  });

  it("rejects invalid appointment durations", () => {
    for (const durationMinutes of [0, 10, 20, 481, 495]) {
      const error = validService({
        durationMinutes,
      }).validateSync();

      assert.ok(error.errors.durationMinutes);
    }
  });

  it("accepts valid 15-minute increments", () => {
    for (const durationMinutes of [15, 30, 45, 60, 480]) {
      assert.equal(
        validService({ durationMinutes }).validateSync(),
        undefined
      );
    }
  });

  it("defaults services to active", () => {
    assert.equal(validService().isActive, true);
  });

  it("supports service deactivation", () => {
    const service = validService({ isActive: false });

    assert.equal(service.validateSync(), undefined);
    assert.equal(service.isActive, false);
  });

  it("declares provider ownership immutable", () => {
    assert.equal(
      Service.schema.path("providerId").options.immutable,
      true
    );
  });

  it("declares marketplace and provider indexes", () => {
    const indexes = Service.schema.indexes();

    assert.ok(
      indexes.some(
        ([fields]) =>
          fields.providerId === 1 &&
          fields.isActive === 1
      )
    );

    assert.ok(
      indexes.some(
        ([fields]) =>
          fields.isActive === 1 &&
          fields.category === 1
      )
    );
  });
});
