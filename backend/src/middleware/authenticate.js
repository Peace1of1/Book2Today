
const User = require("../models/User");
const { verifyToken } = require("../services/tokenService");

function createAuthMiddleware({
  UserModel = User,
  verifyTokenFn = verifyToken,
} = {}) {
  async function authenticate(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    try {
      const payload = verifyTokenFn(token);
      const user = await UserModel.findById(payload.sub);

      if (!user) {
        return res.status(401).json({
          message: "Invalid or expired authentication.",
        });
      }

      req.user = user;
      return next();
    } catch (error) {
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError" ||
        error.name === "NotBeforeError"
      ) {
        return res.status(401).json({
          message: "Invalid or expired authentication.",
        });
      }

      return next(error);
    }
  }

  return { authenticate };
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You do not have permission to access this resource.",
      });
    }

    return next();
  };
}

const { authenticate } = createAuthMiddleware();

module.exports = {
  authenticate,
  requireRole,
  createAuthMiddleware,
};
