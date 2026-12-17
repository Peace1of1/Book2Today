const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const {
  createToken,
  verifyToken,
  validateTokenConfiguration,
} = require("../src/services/tokenService");

function configure(t) {
  const previousSecret = process.env.JWT_SECRET;
  const previousExpiry = process.env.JWT_EXPIRES_IN;

  process.env.JWT_SECRET =
    crypto.randomBytes(64).toString("hex");

  process.env.JWT_EXPIRES_IN = "30m";

  t.after(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }

    if (previousExpiry === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = previousExpiry;
    }
  });
}

test("accepts valid JWT configuration", (t) => {
  configure(t);

  assert.doesNotThrow(validateTokenConfiguration);
});

test("rejects missing JWT secret", (t) => {
  configure(t);
  delete process.env.JWT_SECRET;

  assert.throws(
    validateTokenConfiguration,
    /JWT_SECRET/
  );
});

test("rejects short JWT secret", (t) => {
  configure(t);
  process.env.JWT_SECRET = "invalid";

  assert.throws(
    validateTokenConfiguration,
    /JWT_SECRET/
  );
});

test("rejects invalid JWT expiration", (t) => {
  configure(t);
  process.env.JWT_EXPIRES_IN = "invalid";

  assert.throws(
    validateTokenConfiguration,
    /expiresIn/
  );
});

test("signs and verifies valid user claims", (t) => {
  configure(t);

  const token = createToken({
    _id: "test-user",
    role: "customer",
  });

  const payload = verifyToken(token);

  assert.equal(payload.sub, "test-user");
  assert.equal(payload.role, "customer");
  assert.equal(payload.iss, "book2today-api");
  assert.equal(payload.aud, "book2today-client");
  assert.equal(payload.exp - payload.iat, 1800);
});

test("rejects tampered JWT signatures", (t) => {
  configure(t);

  const token = createToken({
    _id: "test-user",
    role: "customer",
  });

  const [header, payload, signature] = token.split(".");

  const replacement = signature[0] === "A" ? "B" : "A";

  const tampered =
    `${header}.${payload}.${replacement}${signature.slice(1)}`;

  assert.throws(
    () => verifyToken(tampered),
    /invalid signature/
  );
});
