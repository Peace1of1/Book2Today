const express = require("express");
const {
  authenticate,
  requireRole,
} = require("../middleware/authenticate");

const {
  createBooking,
  listBookings,
  updateBooking,
} = require("../controllers/bookingController");

const router = express.Router();

router.use(authenticate);

router.post("/", requireRole("customer"), createBooking);
router.get("/mine", listBookings);
router.patch("/:id", updateBooking);

module.exports = router;
