const express = require("express");
const rateLimit = require("express-rate-limit");

const {
  authenticate,
  requireRole,
} = require("../middleware/authenticate");

const {
  createAIController,
} = require("../controllers/aiController");

function createAIRouter({
  authenticateMiddleware = authenticate,
  customerMiddleware = requireRole("customer"),
  controller = createAIController(),
} = {}) {
  const router = express.Router();

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: req => String(req.user._id),
    message: {
      message: "AI request limit reached. Please try again later.",
    },
  });

  router.post(
    "/recommendations",
    authenticateMiddleware,
    customerMiddleware,
    aiLimiter,
    controller.getRecommendations
  );

  return router;
}

module.exports = createAIRouter();
module.exports.createAIRouter = createAIRouter;
