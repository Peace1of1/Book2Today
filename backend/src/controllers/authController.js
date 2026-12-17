const argon2 = require("argon2");
const mongoose = require("mongoose");
const User = require("../models/User");
const tokenService = require("../services/tokenService");

function createAuthController({
  UserModel = User,
  tokenService: tokens = tokenService,
  passwordService = argon2,
} = {}) {
  async function register(req, res, next) {
    try {
      const { name, email, password, role } = req.body || {};

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string"
      ) {
        return res.status(400).json({
          message: "Name, email, and password are required.",
        });
      }

      const normalizedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (normalizedName.length < 2 || normalizedName.length > 80) {
        return res.status(400).json({
          message: "Name must be between 2 and 80 characters.",
        });
      }

      if (
        normalizedEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ) {
        return res.status(400).json({
          message: "Please provide a valid email address.",
        });
      }

      if (password.length < 12 || password.length > 128) {
        return res.status(400).json({
          message: "Password must be between 12 and 128 characters.",
        });
      }

      if (!["customer", "provider"].includes(role)) {
        return res.status(400).json({
          message: "Role must be customer or provider.",
        });
      }

      const existingUser = await UserModel.findOne({
        email: normalizedEmail,
      });

      if (existingUser) {
        return res.status(409).json({
          message: "An account with this email already exists.",
        });
      }

      const passwordHash = await passwordService.hash(password);

      const userId = new mongoose.Types.ObjectId();

      const token = tokens.createToken({
        _id: userId,
        role,
      });

      const user = await UserModel.create({
        _id: userId,
        name: normalizedName,
        email: normalizedEmail,
        passwordHash,
        role,
      });

      return res.status(201).json({
        message: "Account created successfully.",
        user: user.toJSON(),
        token,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          message: "An account with this email already exists.",
        });
      }

      next(error);
    }
  }

  async function login(req, res, next) {
    try {
      const { email, password } = req.body || {};

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        !password
      ) {
        return res.status(400).json({
          message: "Email and password are required.",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const user = await UserModel.findOne({
        email: normalizedEmail,
      }).select("+passwordHash");

      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({
          message: "Invalid email or password.",
        });
      }

      const token = tokens.createToken(user);

      return res.status(200).json({
        message: "Login successful.",
        user: user.toJSON(),
        token,
      });
    } catch (error) {
      next(error);
    }
  }

  async function getCurrentUser(req, res) {
    return res.status(200).json({
      user: req.user.toJSON(),
    });
  }

  return { register, login, getCurrentUser };
}

const handlers = createAuthController();

module.exports = {
  ...handlers,
  createAuthController,
};
