const jwt = require("jsonwebtoken");

const TOKEN_ISSUER = "book2today-api";
const TOKEN_AUDIENCE = "book2today-client";

function getSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error("JWT_SECRET must be at least 64 characters.");
  }

  return secret;
}

function createToken(user) {
  return jwt.sign(
    {
      role: user.role,
    },
    getSecret(),
    {
      algorithm: "HS256",
      subject: user._id.toString(),
      expiresIn: process.env.JWT_EXPIRES_IN || "30m",
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    }
  );
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

function validateTokenConfiguration() {
  const token = createToken({
    _id: "startup-validation",
    role: "customer",
  });

  verifyToken(token);
}

module.exports = {
  createToken,
  verifyToken,
  validateTokenConfiguration,
};
