const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api"
).replace(/\/+$/, "");

export async function api(path, options = {}) {
  const { token, body, headers, ...rest } = options;

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      ...(body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    let message =
      data.message || "Unable to complete the request.";

    if (response.status === 429) {
      const retryAfter = Number(
        response.headers.get("Retry-After")
      );

      message = data.message || "Too many requests.";

      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        const minutes = Math.ceil(retryAfter / 60);
        message += ` Retry in approximately ${minutes} minute(s).`;
      } else if (!data.message) {
        message += " Please try again later.";
      }
    }

    const error = new Error(message);

    error.status = response.status;
    throw error;
  }

  return data;
}
