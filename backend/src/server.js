require("dotenv").config();

const app = require("./app");
const connectDatabase = require("./config/database");
const {
  validateTokenConfiguration,
} = require("./services/tokenService");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    validateTokenConfiguration();
    console.log("JWT configuration validated.");

    await connectDatabase();

    await Promise.all([
      require("./models/User").init(),
      require("./models/ProviderProfile").init(),
      require("./models/Service").init(),
      require("./models/Availability").init(),
      require("./models/Booking").init(),
      require("./models/SlotReservation").init(),
    ]);

    app.listen(PORT, () => {
      console.log(`Book2Today API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
