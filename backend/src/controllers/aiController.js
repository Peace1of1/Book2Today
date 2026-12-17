const Service = require("../models/Service");
const { recommendServices } = require("../services/aiService");

function createAIController({
  ServiceModel = Service,
  recommend = recommendServices,
} = {}) {

  async function getRecommendations(req, res, next) {
    const { query } = req.body || {};

    if (
      typeof query !== "string" ||
      query.trim().length < 3 ||
      query.length > 500
    ) {
      return res.status(400).json({
        message: "Describe your service needs in 3 to 500 characters.",
      });
    }

    try {
      const services = await ServiceModel
        .find({ isActive: true })
        .select("_id title category description price durationMinutes")
        .sort({ createdAt: -1, _id: -1 })
        .limit(50)
        .lean();

      if (!services.length) {
        return res.json({
          recommendations: [],
          message: "No services are currently available.",
        });
      }

      const catalog = services.map(service => ({
        id: String(service._id),
        title: service.title,
        category: service.category,
        description: service.description,
        priceInCents: service.price,
        currency: "USD",
        durationMinutes: service.durationMinutes,
      }));

      let recommendedIds;

      try {
        recommendedIds = await recommend(query.trim(), catalog);

        if (
          !Array.isArray(recommendedIds) ||
          !recommendedIds.every(id => typeof id === "string")
        ) {
          throw new Error("Invalid recommendation format.");
        }
      } catch (error) {
        console.error("AI recommendation error:", error.name);

        return res.status(503).json({
          message: "AI recommendations are temporarily unavailable. Please browse services or try again later.",
        });
      }

      const allowedIds = new Set(
        services.map(service => String(service._id))
      );

      const validIds = [...new Set(recommendedIds)]
        .filter(id => allowedIds.has(id))
        .slice(0, 5);

      if (!validIds.length) {
        return res.json({
          recommendations: [],
          message: "No matching services found. Try describing your needs differently.",
        });
      }

      // Recheck active listings after the AI request.
      const currentServices = await ServiceModel
        .find({
          _id: { $in: validIds },
          isActive: true,
        })
        .select("_id title category description price durationMinutes")
        .lean();

      const serviceMap = new Map(
        currentServices.map(service => [
          String(service._id),
          service,
        ])
      );

      const recommendations = validIds
        .map(id => serviceMap.get(id))
        .filter(Boolean);

      return res.json({
        recommendations,
        message: recommendations.length
          ? "Here are services that may match your needs."
          : "Matching services are no longer available.",
      });

    } catch (error) {
      return next(error);
    }
  }

  return { getRecommendations };
}

module.exports = { createAIController };
