const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const ProviderProfile = require("../src/models/ProviderProfile");

function validProfile(overrides = {}) {
  return new ProviderProfile({
    userId: new mongoose.Types.ObjectId(),
    businessName: "Miami Home Services",
    description: "Professional home maintenance.",
    contactInformation: {
      email: "CONTACT@example.com",
      phone: "+1 305 555 0100",
    },
    location: "Miami, FL",
    ...overrides,
  });
}

describe("ProviderProfile Model", () => {
  it("accepts a valid provider profile", () => {
    assert.equal(validProfile().validateSync(), undefined);
  });

  it("requires a user ID", () => {
    const error = validProfile({
      userId: undefined,
    }).validateSync();

    assert.ok(error.errors.userId);
  });

  it("requires a business name", () => {
    const error = validProfile({
      businessName: "",
    }).validateSync();

    assert.ok(error.errors.businessName);
  });

  it("rejects an excessively long business name", () => {
    const error = validProfile({
      businessName: "a".repeat(101),
    }).validateSync();

    assert.ok(error.errors.businessName);
  });

  it("requires a location", () => {
    const error = validProfile({
      location: "",
    }).validateSync();

    assert.ok(error.errors.location);
  });

  it("rejects an invalid contact email", () => {
    const error = validProfile({
      contactInformation: {
        email: "invalid-email",
      },
    }).validateSync();

    assert.ok(error.errors["contactInformation.email"]);
  });

  it("normalizes contact email", () => {
    const profile = validProfile();

    assert.equal(
      profile.contactInformation.email,
      "contact@example.com"
    );
  });

  it("rejects an excessively long description", () => {
    const error = validProfile({
      description: "a".repeat(1001),
    }).validateSync();

    assert.ok(error.errors.description);
  });

  it("declares a unique user ID index", () => {
    const indexes = ProviderProfile.schema.indexes();

    assert.ok(
      indexes.some(
        ([fields, options]) =>
          fields.userId === 1 && options.unique === true
      )
    );
  });

  it("declares ownership immutable", () => {
    assert.equal(
      ProviderProfile.schema.path("userId").options.immutable,
      true
    );
  });
});
