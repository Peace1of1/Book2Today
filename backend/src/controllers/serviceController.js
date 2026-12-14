const mongoose = require("mongoose");
const Service = require("../models/Service");
const ProviderProfile = require("../models/ProviderProfile");

const {
  validateServiceInput,
} = require("../validators/serviceValidator");

function createServiceController({
  ServiceModel = Service,
  ProfileModel = ProviderProfile,
} = {}) {
  async function listServices(req, res, next) {
    try {
      const filter = { isActive: true };

      if (req.query.category !== undefined) {
        if (!Service.SERVICE_CATEGORIES.includes(req.query.category)) {
          return res.status(400).json({
            message: "Invalid category.",
          });
        }

        filter.category = req.query.category;
      }

      const page = Number(req.query.page ?? 1);

      if (!Number.isInteger(page) || page < 1 || page > 1000) {
        return res.status(400).json({
          message: "Invalid page number.",
        });
      }

      const limit = 50;

      const services = await ServiceModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit);

      return res.json({ services, page, limit });
    } catch (error) {
      return next(error);
    }
  }

  async function getService(req, res, next) {
    try {
      if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({
          message: "Invalid service ID.",
        });
      }

      const service = await ServiceModel.findOne({
        _id: req.params.id,
        isActive: true,
      });

      if (!service) {
        return res.status(404).json({
          message: "Service not found.",
        });
      }

      return res.json({ service });
    } catch (error) {
      return next(error);
    }
  }

  async function getMyServices(req, res, next) {
    try {
      const services = await ServiceModel.find({
        providerId: req.user._id,
      }).sort({ createdAt: -1 });

      return res.json({ services });
    } catch (error) {
      return next(error);
    }
  }

  async function createService(req, res, next) {
    try {
      const { data, error } = validateServiceInput(req.body);

      if (error) {
        return res.status(400).json({ message: error });
      }

      const profile = await ProfileModel.findOne({
        userId: req.user._id,
      });

      if (!profile) {
        return res.status(400).json({
          message: "Create a provider profile first.",
        });
      }

      const service = await ServiceModel.create({
        ...data,
        providerId: req.user._id,
      });

      return res.status(201).json({ service });
    } catch (error) {
      return next(error);
    }
  }

  async function updateService(req, res, next) {
    try {
      if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({
          message: "Invalid service ID.",
        });
      }

      const { data, error } = validateServiceInput(
        req.body,
        { partial: true }
      );

      if (error) {
        return res.status(400).json({ message: error });
      }

      const service = await ServiceModel.findOneAndUpdate(
        {
          _id: req.params.id,
          providerId: req.user._id,
        },
        { $set: data },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!service) {
        return res.status(404).json({
          message: "Service not found.",
        });
      }

      return res.json({ service });
    } catch (error) {
      return next(error);
    }
  }

  return {
    listServices,
    getService,
    getMyServices,
    createService,
    updateService,
  };
}

module.exports = {
  ...createServiceController(),
  createServiceController,
};
