const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const argon2 = require("argon2");
const User = require("../src/models/User");

describe("User Model", () => {
  it("requires a name", async () => {
    const user = new User({
      email: "test@example.com",
      passwordHash: "test-hash",
    });
    const error = await user.validate().catch((error) => error);
    assert.ok(error.errors.name);
  });

  it("normalizes email addresses", () => {
    const user = new User({
      name: "Test User",
      email: "  TEST@EXAMPLE.COM  ",
      passwordHash: "test-hash",
    });
    assert.equal(user.email, "test@example.com");
  });

  it("rejects invalid email addresses", async () => {
    const user = new User({
      name: "Test User",
      email: "invalid-email",
      passwordHash: "test-hash",
    });
    const error = await user.validate().catch((error) => error);
    assert.ok(error.errors.email);
  });

  it("defaults new accounts to customer", () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      passwordHash: "test-hash",
    });
    assert.equal(user.role, "customer");
  });

  it("rejects unauthorized role values", async () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      passwordHash: "test-hash",
      role: "admin",
    });
    const error = await user.validate().catch((error) => error);
    assert.ok(error.errors.role);
  });

  it("requires a password hash", async () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
    });
    const error = await user.validate().catch((error) => error);
    assert.ok(error.errors.passwordHash);
  });

  it("does not expose password hashes in JSON", async () => {
    const hash = await argon2.hash("Test-Password-123!");
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      passwordHash: hash,
    });
    const output = user.toJSON();

    assert.equal(output.passwordHash, undefined);
    assert.equal(output.__v, undefined);
  });

  it("excludes password hashes from normal queries", () => {
    assert.equal(User.schema.path("passwordHash").options.select, false);
  });

  it("verifies correct passwords", async () => {
    const hash = await argon2.hash("Test-Password-123!");
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      passwordHash: hash,
    });
    assert.equal(await user.comparePassword("Test-Password-123!"), true);
  });

  it("rejects incorrect and empty passwords", async () => {
    const hash = await argon2.hash("Test-Password-123!");
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      passwordHash: hash,
    });

    assert.equal(await user.comparePassword("Wrong-Password"), false);
    assert.equal(await user.comparePassword(""), false);
    assert.equal(await user.comparePassword(null), false);
  });
});
