
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  updateUserRole,
  deleteUser,
} = require("../controllers/profileController");
router.use(protect);

router.delete("/:id", deleteUser);
router.put("/:id/role", updateUserRole);
// Get my profile
router.get("/me", getMyProfile);

// Update my profile
router.put("/me", updateMyProfile);

// Get all users (Admin only)
router.get("/", getAllUsers);

module.exports = router;
