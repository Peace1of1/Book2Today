const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");

const { createAuthRouter } = require("../src/routes/authRoutes");

const users = new Map();
let nextId = 1;

const fakePasswordService = {
  async hash(password) {
    return `hashed:${password}`;
  },
};

const fakeTokenService = {
  createToken(user) {
    return `valid-token-${user._id}`;
  },

  verifyToken(token) {
    if (!token.startsWith("valid-token-")) {
      const error = new Error("Invalid token");
      error.name = "JsonWebTokenError";
      throw error;
    }

    return { sub: token.replace("valid-token-", "") };
  },
};

const fakeUserModel = {
  findOne({ email }) {
    const query = {
      select() {
        return query;
      },

      then(resolve, reject) {
        return Promise.resolve(users.get(email) || null)
          .then(resolve, reject);
      },
    };

    return query;
  },

  async create(data) {
    if (users.has(data.email)) {
      const error = new Error("Duplicate email");
      error.code = 11000;
      throw error;
    }

    const user = {
      _id: String(nextId++),
      ...data,

      async comparePassword(password) {
        return this.passwordHash === `hashed:${password}`;
      },

      toJSON() {
        return {
          _id: this._id,
          name: this.name,
          email: this.email,
          role: this.role,
        };
      },
    };

    users.set(user.email, user);
    return user;
  },

  async findById(id) {
    return [...users.values()].find((user) => user._id === id) || null;
  },
};

function createTestApp() {
  users.clear();
  nextId = 1;

  const app = express();
  app.use(express.json());

  app.use(
    "/api/auth",
    createAuthRouter({
      UserModel: fakeUserModel,
      tokens: fakeTokenService,
      passwordService: fakePasswordService,
      verifyTokenFn: fakeTokenService.verifyToken,
    })
  );

  return app;
}

test("registers a customer and returns a token without exposing the password hash", async () => {
  const app = createTestApp();

  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test Customer",
      email: "CUSTOMER@EXAMPLE.COM",
      password: "secure-password-123",
      role: "customer",
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.user.email, "customer@example.com");
  assert.equal(response.body.user.role, "customer");
  assert.equal(response.body.token, "valid-token-1");
  assert.equal(response.body.user.passwordHash, undefined);

  const storedUser = users.get("customer@example.com");
  assert.equal(storedUser.passwordHash, "hashed:secure-password-123");
});

test("registers a provider", async () => {
  const app = createTestApp();

  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test Provider",
      email: "provider@example.com",
      password: "secure-password-123",
      role: "provider",
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.user.role, "provider");
});

test("rejects duplicate email addresses", async () => {
  const app = createTestApp();

  const payload = {
    name: "Test Customer",
    email: "customer@example.com",
    password: "secure-password-123",
    role: "customer",
  };

  await request(app).post("/api/auth/register").send(payload);

  const response = await request(app)
    .post("/api/auth/register")
    .send(payload);

  assert.equal(response.status, 409);
});

test("rejects invalid registration data", async () => {
  const app = createTestApp();

  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "A",
      email: "invalid-email",
      password: "short",
      role: "admin",
    });

  assert.equal(response.status, 400);
});

test("logs in with valid credentials", async () => {
  const app = createTestApp();

  await request(app).post("/api/auth/register").send({
    name: "Test Customer",
    email: "customer@example.com",
    password: "secure-password-123",
    role: "customer",
  });

  const response = await request(app)
    .post("/api/auth/login")
    .send({
      email: "CUSTOMER@EXAMPLE.COM",
      password: "secure-password-123",
    });

  assert.equal(response.status, 200);
  assert.equal(response.body.message, "Login successful.");
  assert.equal(response.body.token, "valid-token-1");
});

test("rejects incorrect login credentials", async () => {
  const app = createTestApp();

  await request(app).post("/api/auth/register").send({
    name: "Test Customer",
    email: "customer@example.com",
    password: "secure-password-123",
    role: "customer",
  });

  const response = await request(app)
    .post("/api/auth/login")
    .send({
      email: "customer@example.com",
      password: "incorrect-password",
    });

  assert.equal(response.status, 401);
});

test("rejects access to /me without a token", async () => {
  const app = createTestApp();

  const response = await request(app).get("/api/auth/me");

  assert.equal(response.status, 401);
});

test("returns the authenticated user from /me", async () => {
  const app = createTestApp();

  await request(app).post("/api/auth/register").send({
    name: "Test Customer",
    email: "customer@example.com",
    password: "secure-password-123",
    role: "customer",
  });

  const response = await request(app)
    .get("/api/auth/me")
    .set("Authorization", "Bearer valid-token-1");

  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, "customer@example.com");
  assert.equal(response.body.user.passwordHash, undefined);
});

test("rejects an invalid authentication token", async () => {
  const app = createTestApp();

  const response = await request(app)
    .get("/api/auth/me")
    .set("Authorization", "Bearer invalid-token");

  assert.equal(response.status, 401);
});
