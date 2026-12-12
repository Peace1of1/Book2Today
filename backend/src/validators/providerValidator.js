function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validateProviderInput(body, { partial = false } = {}) {
  if (!isObject(body)) {
    return { error: "Request body must be an object." };
  }

  const data = {};

  const fields = {
    businessName: { min: 2, max: 100 },
    description: { min: 0, max: 1000 },
    location: { min: 1, max: 200 },
  };

  for (const [field, limits] of Object.entries(fields)) {
    if (!Object.hasOwn(body, field)) {
      if (!partial && field !== "description") {
        return { error: `${field} is required.` };
      }

      continue;
    }

    if (typeof body[field] !== "string") {
      return { error: `${field} must be a string.` };
    }

    const value = body[field].trim();

    if (value.length < limits.min || value.length > limits.max) {
      return { error: `Invalid ${field} length.` };
    }

    data[field] = value;
  }

  if (Object.hasOwn(body, "contactInformation")) {
    const contact = body.contactInformation;

    if (!isObject(contact)) {
      return { error: "Invalid contact information." };
    }

    const cleanContact = {};

    if (Object.hasOwn(contact, "email")) {
      if (typeof contact.email !== "string") {
        return { error: "Contact email must be a string." };
      }

      const email = contact.email.trim().toLowerCase();

      if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return { error: "Invalid contact email." };
      }

      cleanContact.email = email;
    }

    if (Object.hasOwn(contact, "phone")) {
      if (typeof contact.phone !== "string") {
        return { error: "Contact phone must be a string." };
      }

      const phone = contact.phone.trim();

      if (
        !/^[+0-9().\s-]{7,30}$/.test(phone) ||
        phone.replace(/\D/g, "").length < 7
      ) {
        return { error: "Invalid contact phone." };
      }

      cleanContact.phone = phone;
    }

    if (Object.keys(cleanContact).length === 0) {
      return { error: "No valid contact fields provided." };
    }

    data.contactInformation = cleanContact;
  }

  if (Object.keys(data).length === 0) {
    return { error: "No valid profile fields provided." };
  }

  return { data };
}

module.exports = { validateProviderInput };
