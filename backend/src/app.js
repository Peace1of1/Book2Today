const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const authRoutes = require("./routes/authRoutes");
const providerRoutes = require("./routes/providerRoutes");
const serviceRoutes = require("./routes/serviceRoutes");

const app = express();

app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
    exposedHeaders: [
      "Retry-After",
      "RateLimit",
      "RateLimit-Policy",
    ],
  })
);

app.use(express.json({ limit: "10kb" }));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 500,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: (req) =>
      req.method === "GET" && req.path === "/api/health",
    message: {
      message: "Too many requests. Please try again later.",
    },
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/availability", require("./routes/availabilityRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/ai", require("./routes/aiRoutes"));


app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "error",
    message: databaseConnected
      ? "Book2Today API and database are running"
      : "Database connection unavailable",
    database: databaseConnected ? "connected" : "disconnected",
  });
});


app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: "Invalid request data." });
  }

  if (error.code === 11000) {
    return res.status(409).json({ message: "Resource conflict." });
  }

  const status = error.status || 500;

  if (status >= 400 && status < 500) {
    return res.status(status).json({ message: error.message });
  }

  console.error("API error:", {
    name: error.name,
    code: error.code || null,
    method: req.method,
    path: req.path,
    diagnostic:
      error.message === "JWT_SECRET must be at least 64 characters."
        ? "Invalid JWT secret configuration"
        : error.message?.includes("expiresIn")
          ? "Invalid JWT expiration configuration"
          : "Unclassified server error",
  });
  return res.status(500).json({ message: "Internal server error." });
});

module.exports = app;

