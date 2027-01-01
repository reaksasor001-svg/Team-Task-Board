
const Team = require("../models/Team");

// CREATE TEAM
exports.createTeam = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({
        message: "Team name is required",
      });
    }

    const team = await Team.create({
      name,
      description,
      members: [req.user.id],
      createdBy: req.user.id,
    });

    res.status(201).json({
      message: "Team created successfully",
      team,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET ALL TEAMS
exports.getTeams = async (req, res) => {
  try {
    const teams = await Team.find({
      members: req.user.id,
    })
      .populate("members", "name email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(teams);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET ONE TEAM
exports.getTeam = async (req, res) => {
  try {
    const team = await Team.findOne({
      _id: req.params.id,
      members: req.user.id,
    })
      .populate("members", "name email")
      .populate("createdBy", "name email");

    if (!team) {
      return res.status(404).json({
        message: "Team not found",
      });
    }

    res.status(200).json(team);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// DELETE TEAM
exports.deleteTeam = async (req, res) => {
  try {
    const team = await Team.findOneAndDelete({
      _id: req.params.id,
      createdBy: req.user.id,
    });

    if (!team) {
      return res.status(404).json({
        message: "Team not found or access denied",
      });
    }

    res.status(200).json({
      message: "Team deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// ADD MEMBER
exports.addMember = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        message: "User ID is required",
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      createdBy: req.user.id,
    });

    if (!team) {
      return res.status(404).json({
        message: "Team not found or access denied",
      });
    }

    if (team.members.some((member) => member.toString() === userId)) {
      return res.status(400).json({
        message: "User is already a team member",
      });
    }

    team.members.push(userId);
    await team.save();

    res.status(200).json({
      message: "Member added successfully",
      team,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// REMOVE MEMBER
exports.removeMember = async (req, res) => {
  try {
    const { userId } = req.body;

    const team = await Team.findOne({
      _id: req.params.id,
      createdBy: req.user.id,
    });

    if (!team) {
      return res.status(404).json({
        message: "Team not found or access denied",
      });
    }

    if (userId === team.createdBy.toString()) {
      return res.status(400).json({
        message: "Team creator cannot be removed",
      });
    }

    team.members = team.members.filter(
      (member) => member.toString() !== userId
    );

    await team.save();

    res.status(200).json({
      message: "Member removed successfully",
      team,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
