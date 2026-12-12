
const express = require("express");
const rateLimit = require("express-rate-limit");

const User = require("../models/User");
const tokenService = require("../services/tokenService");
const argon2 = require("argon2");

const {
  createAuthController,
} = require("../controllers/authController");

const {
  createAuthMiddleware,
} = require("../middleware/authenticate");

function createAuthRouter({
  UserModel = User,
  tokens = tokenService,
  passwordService = argon2,
  verifyTokenFn = tokens.verifyToken,
} = {}) {
  const router = express.Router();

  const { register, login, getCurrentUser } = createAuthController({
    UserModel,
    tokenService: tokens,
    passwordService,
  });

  const { authenticate } = createAuthMiddleware({
    UserModel,
    verifyTokenFn,
  });

  const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      message: "Too many registration attempts. Please try again later.",
    },
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      message: "Too many login attempts. Please try again later.",
    },
  });

  router.post("/register", registrationLimiter, register);
  router.post("/login", loginLimiter, login);
  router.get("/me", authenticate, getCurrentUser);

  return router;
}

const router = createAuthRouter();

module.exports = router;
module.exports.createAuthRouter = createAuthRouter;
