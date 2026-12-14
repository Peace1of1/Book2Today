const { SERVICE_CATEGORIES } = require("../models/Service");

function validateServiceInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Invalid request body." };
  }

  const data = {};

  const rules = {
    title: [3, 100],
    description: [10, 2000],
  };

  for (const [field, [min, max]] of Object.entries(rules)) {
    if (!Object.hasOwn(body, field)) {
      if (!partial) return { error: `${field} is required.` };
      continue;
    }

    if (typeof body[field] !== "string") {
      return { error: `Invalid ${field}.` };
    }

    const value = body[field].trim();

    if (value.length < min || value.length > max) {
      return { error: `Invalid ${field} length.` };
    }

    data[field] = value;
  }

  if (!partial || Object.hasOwn(body, "category")) {
    if (!SERVICE_CATEGORIES.includes(body.category)) {
      return { error: "Invalid service category." };
    }

    data.category = body.category;
  }

  if (!partial || Object.hasOwn(body, "price")) {
    if (!Number.isSafeInteger(body.price) || body.price < 0) {
      return { error: "Price must be a nonnegative integer in cents." };
    }

    data.price = body.price;
  }

  if (!partial || Object.hasOwn(body, "durationMinutes")) {
    const duration = body.durationMinutes;

    if (
      !Number.isInteger(duration) ||
      duration < 15 ||
      duration > 480 ||
      duration % 15 !== 0
    ) {
      return { error: "Invalid service duration." };
    }

    data.durationMinutes = duration;
  }

  if (Object.hasOwn(body, "isActive")) {
    if (typeof body.isActive !== "boolean") {
      return { error: "isActive must be a boolean." };
    }

    data.isActive = body.isActive;
  }

  if (!Object.keys(data).length) {
    return { error: "No valid service fields provided." };
  }

  return { data };
}

module.exports = { validateServiceInput };
