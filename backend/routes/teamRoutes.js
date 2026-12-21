
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createTeam,
  getTeams,
  getTeam,
  addMember,
  removeMember,
} = require("../controllers/teamController");

router.use(protect);

router.post("/", createTeam);
router.get("/", getTeams);
router.get("/:id", getTeam);
router.post("/:id/members", addMember);
router.delete("/:id/members", removeMember);

module.exports = router;
