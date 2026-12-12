const ProviderProfile = require("../models/ProviderProfile");
const {
  validateProviderInput,
} = require("../validators/providerValidator");

function createProviderController({
  ProfileModel = ProviderProfile,
} = {}) {
  function handleError(error, res, next) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "A provider profile already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Invalid provider profile information.",
      });
    }

    return next(error);
  }

  async function createProfile(req, res, next) {
    try {
      const { data, error } = validateProviderInput(req.body);

      if (error) {
        return res.status(400).json({ message: error });
      }

      const existingProfile = await ProfileModel.findOne({
        userId: req.user._id,
      });

      if (existingProfile) {
        return res.status(409).json({
          message: "A provider profile already exists.",
        });
      }

      const profile = await ProfileModel.create({
        ...data,
        userId: req.user._id,
      });

      return res.status(201).json({
        message: "Provider profile created successfully.",
        profile,
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }

  async function getProfile(req, res, next) {
    try {
      const profile = await ProfileModel.findOne({
        userId: req.user._id,
      });

      if (!profile) {
        return res.status(404).json({
          message: "Provider profile not found.",
        });
      }

      return res.status(200).json({ profile });
    } catch (error) {
      return handleError(error, res, next);
    }
  }

  async function updateProfile(req, res, next) {
    try {
      const { data, error } = validateProviderInput(
        req.body,
        { partial: true }
      );

      if (error) {
        return res.status(400).json({ message: error });
      }

      const { contactInformation, ...updates } = data;

      if (contactInformation) {
        for (const [field, value] of Object.entries(contactInformation)) {
          updates[`contactInformation.${field}`] = value;
        }
      }

      const profile = await ProfileModel.findOneAndUpdate(
        { userId: req.user._id },
        { $set: updates },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!profile) {
        return res.status(404).json({
          message: "Provider profile not found.",
        });
      }

      return res.status(200).json({
        message: "Provider profile updated successfully.",
        profile,
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }

  return {
    createProfile,
    getProfile,
    updateProfile,
  };
}

module.exports = {
  ...createProviderController(),
  createProviderController,
};
