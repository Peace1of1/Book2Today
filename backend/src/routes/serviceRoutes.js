const express = require("express");

const {
  createServiceController,
} = require("../controllers/serviceController");

const {
  authenticate,
  requireRole,
} = require("../middleware/authenticate");

function createServiceRouter({
  ServiceModel,
  ProfileModel,
  authenticateFn = authenticate,
} = {}) {
  const router = express.Router();

  const controller = createServiceController({
    ServiceModel,
    ProfileModel,
  });

  router.get("/", controller.listServices);

  router.get(
    "/mine",
    authenticateFn,
    requireRole("provider"),
    controller.getMyServices
  );

  router.get("/:id", controller.getService);

  router.post(
    "/",
    authenticateFn,
    requireRole("provider"),
    controller.createService
  );

  router.patch(
    "/:id",
    authenticateFn,
    requireRole("provider"),
    controller.updateService
  );

  return router;
}

module.exports = createServiceRouter();
module.exports.createServiceRouter = createServiceRouter;
