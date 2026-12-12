const express = require("express");

const {
  createProviderController,
} = require("../controllers/providerController");

const {
  authenticate,
  requireRole,
} = require("../middleware/authenticate");

function createProviderRouter({
  ProfileModel,
  authenticateFn = authenticate,
} = {}) {
  const router = express.Router();

  const {
    createProfile,
    getProfile,
    updateProfile,
  } = createProviderController({ ProfileModel });

  router.use(authenticateFn);
  router.use(requireRole("provider"));

  router.post("/profile", createProfile);
  router.get("/profile", getProfile);
  router.patch("/profile", updateProfile);

  return router;
}

module.exports = createProviderRouter();
module.exports.createProviderRouter = createProviderRouter;
