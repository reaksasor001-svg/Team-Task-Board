const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  sendInvitation,
  acceptInvitation,
} = require("../controllers/invitationController");

// Accept invitation (must come before /:teamId)
router.post("/accept", protect, acceptInvitation);

// Send invitation
router.post("/:teamId", protect, sendInvitation);

module.exports = router;