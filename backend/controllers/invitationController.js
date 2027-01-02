
const crypto = require("crypto");
const Invitation = require("../models/Invitation");
const Team = require("../models/Team");
const User = require("../models/User");
const sendTeamInvitation = require("../config/emailService");

// SEND INVITATION
exports.sendInvitation = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const team = await Team.findOne({
      _id: req.params.teamId,
      createdBy: req.user.id,
    });

    if (!team) {
      return res.status(404).json({
        message: "Team not found or access denied",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (
      existingUser &&
      team.members.some(
        (member) => member.toString() === existingUser._id.toString()
      )
    ) {
      return res.status(400).json({
        message: "This user is already a team member",
      });
    }

    const existingInvitation = await Invitation.findOne({
      team: team._id,
      email: normalizedEmail,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (existingInvitation) {
      return res.status(400).json({
        message: "An active invitation already exists for this email",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const invitation = await Invitation.create({
      team: team._id,
      email: normalizedEmail,
      invitedBy: req.user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const frontendUrl =
      process.env.FRONTEND_URL || "http://127.0.0.1:5500/Frontend";

    const invitationUrl =
      `${frontendUrl}/acceptInvitation.html?token=${rawToken}`;

    try {
      await sendTeamInvitation({
        to: normalizedEmail,
        teamName: team.name,
        inviterName: req.user.name || "A team owner",
        invitationUrl,
      });
    } catch (emailError) {
      await Invitation.findByIdAndDelete(invitation._id);

      return res.status(500).json({
        message: "Could not send invitation email",
        error: emailError.message,
      });
    }

    res.status(201).json({
      message: "Invitation sent successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

const acceptInvitation = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        message: "Invitation token is required",
      });
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const invitation = await Invitation.findOne({
      tokenHash,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (!invitation) {
      return res.status(400).json({
        message: "Invitation is invalid or expired",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      return res.status(403).json({
        message: "This invitation belongs to another email address",
      });
    }

    const team = await Team.findById(invitation.team);

    if (!team) {
      return res.status(404).json({
        message: "Team no longer exists",
      });
    }

    if (
      !team.members.some(
        (member) => member.toString() === user._id.toString()
      )
    ) {
      team.members.push(user._id);
      await team.save();
    }

    invitation.status = "accepted";
    await invitation.save();

    res.status(200).json({
      message: "You successfully joined the team!",
      teamId: team._id,
      teamName: team.name,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

exports.acceptInvitation = acceptInvitation;
